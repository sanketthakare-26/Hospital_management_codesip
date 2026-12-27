import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createSeedDatabase } from '../data/mockData';
import {
  APPOINTMENT_STATUS,
  DEFAULT_TAX_RATE,
  DOCTOR_AVAILABILITY,
  INVOICE_STATUS,
  PAYMENT_METHODS,
  STORAGE_KEYS,
  USER_ROLES,
  normalizeAppointmentStatus,
} from '../utils/constants';
import {
  formatCurrency,
  generateId,
  generateInvoiceNumber,
  generateMRN,
  getFullName,
  getTodayISO,
} from '../utils/formatters';

const AppDataContext = createContext(null);

function normalizeDb(parsed) {
  const seed = createSeedDatabase();
  const doctors = (parsed.doctors || seed.doctors).map((d) => ({
    ...d,
    status: d.status || 'active',
  }));
  const appointments = (parsed.appointments || seed.appointments).map((a) => ({
    ...a,
    status: normalizeAppointmentStatus(a.status),
  }));
  return {
    ...seed,
    ...parsed,
    doctors,
    appointments,
    lab_orders: Array.isArray(parsed.lab_orders) ? parsed.lab_orders : seed.lab_orders,
    follow_ups: Array.isArray(parsed.follow_ups) ? parsed.follow_ups : [],
  };
}

function loadInitialDb() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DB_STATE);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.patients) && Array.isArray(parsed.doctors)) {
        return normalizeDb(parsed);
      }
    }
  } catch {
    // Fallback to seed
  }
  return createSeedDatabase();
}

function loadInitialCurrency() {
  try {
    localStorage.setItem(STORAGE_KEYS.CURRENCY, 'INR');
  } catch {
    // Ignore storage errors
  }
  return 'INR';
}

function generateUniqueDailyToken(appointments, dateISO) {
  const used = new Set(
    appointments
      .filter((a) => a.appointment_date === dateISO && a.token_number)
      .map((a) => a.token_number)
  );
  let seq = 1;
  let token = `T-${String(seq).padStart(3, '0')}`;
  while (used.has(token)) {
    seq += 1;
    token = `T-${String(seq).padStart(3, '0')}`;
  }
  return token;
}

export function AppDataProvider({ children }) {
  const [db, setDb] = useState(loadInitialDb);
  const [currency, setCurrencyState] = useState(loadInitialCurrency);
  const dbRef = useRef(db);
  dbRef.current = db;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.DB_STATE, JSON.stringify(db));
    } catch {
      // Ignore quota errors
    }
  }, [db]);

  // Cross-tab live sync between Reception and Doctor tabs
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === STORAGE_KEYS.DB_STATE && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (parsed && Array.isArray(parsed.patients)) {
            const next = normalizeDb(parsed);
            dbRef.current = next;
            setDb(next);
          }
        } catch {
          // Ignore malformed payload
        }
      } else if (e.key === STORAGE_KEYS.CURRENCY && e.newValue) {
        setCurrencyState(e.newValue);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setCurrency = useCallback(() => {
    setCurrencyState('INR');
    try {
      localStorage.setItem(STORAGE_KEYS.CURRENCY, 'INR');
    } catch {
      // Ignore storage errors
    }
  }, []);

  const formatMoney = useCallback(
    (amountInINR, options) => formatCurrency(amountInINR, currency, options),
    [currency]
  );

  const appendActivity = (list, title, description, type = 'general') => [
    {
      id: generateId('act'),
      title,
      description,
      type,
      timestamp: new Date().toISOString(),
    },
    ...(list || []).slice(0, 29),
  ];

  // Lookup maps
  const patientMap = useMemo(
    () => Object.fromEntries(db.patients.map((p) => [p.id, p])),
    [db.patients]
  );

  const doctorMap = useMemo(
    () => Object.fromEntries(db.doctors.map((d) => [d.id, d])),
    [db.doctors]
  );

  const activeDoctors = useMemo(
    () => db.doctors.filter((d) => (d.status || 'active') === 'active'),
    [db.doctors]
  );

  // Centralized query helpers (shared across Reception & Doctor)
  const getAppointmentsByDoctor = useCallback(
    (doctorId) => db.appointments.filter((a) => a.doctor_id === doctorId),
    [db.appointments]
  );

  const getTodaysAppointments = useCallback(
    (doctorId = null) => {
      const today = getTodayISO();
      return db.appointments
        .filter(
          (a) =>
            a.appointment_date === today &&
            (!doctorId || a.doctor_id === doctorId)
        )
        .sort((a, b) => (a.token_number || '').localeCompare(b.token_number || ''));
    },
    [db.appointments]
  );

  const getOngoingPatients = useCallback(
    (doctorId = null) =>
      getTodaysAppointments(doctorId).filter(
        (a) => normalizeAppointmentStatus(a.status) === APPOINTMENT_STATUS.ONGOING
      ),
    [getTodaysAppointments]
  );

  const getCompletedPatients = useCallback(
    (doctorId = null) =>
      getTodaysAppointments(doctorId).filter(
        (a) => normalizeAppointmentStatus(a.status) === APPOINTMENT_STATUS.COMPLETED
      ),
    [getTodaysAppointments]
  );

  // Patient actions
  const registerPatient = useCallback((payload) => {
    const prev = dbRef.current;
    const nameStr = (payload.full_name || getFullName(payload)).trim();
    const parts = nameStr.split(/\s+/);
    const created = {
      ...payload,
      id: generateId('pat'),
      mrn: generateMRN(prev.patients.length),
      full_name: nameStr,
      first_name: payload.first_name || parts[0] || nameStr,
      last_name: payload.last_name ?? parts.slice(1).join(' '),
      registration_date: payload.registration_date || getTodayISO(),
      status: payload.status || 'active',
      created_at: new Date().toISOString(),
    };
    const next = {
      ...prev,
      patients: [created, ...prev.patients],
      activity_log: appendActivity(
        prev.activity_log,
        'New patient registered',
        `${created.full_name} assigned ID ${created.mrn}`,
        'patient'
      ),
    };
    dbRef.current = next;
    setDb(next);
    return created;
  }, []);

  const updatePatient = useCallback((id, updates) => {
    const prev = dbRef.current;
    const existing = prev.patients.find((p) => p.id === id);
    if (!existing) return null;
    const nameStr = (updates.full_name ?? existing.full_name ?? getFullName(existing)).trim();
    const parts = nameStr.split(/\s+/);
    const merged = {
      ...existing,
      ...updates,
      full_name: nameStr,
      first_name: updates.first_name ?? parts[0],
      last_name: updates.last_name ?? parts.slice(1).join(' '),
      updated_at: new Date().toISOString(),
    };
    const next = {
      ...prev,
      patients: prev.patients.map((p) => (p.id === id ? merged : p)),
      activity_log: appendActivity(
        prev.activity_log,
        'Patient record updated',
        `${merged.full_name} (${merged.mrn}) updated`,
        'patient'
      ),
    };
    dbRef.current = next;
    setDb(next);
    return merged;
  }, []);

  const deletePatient = useCallback((id) => {
    setDb((prev) => {
      const target = prev.patients.find((p) => p.id === id);
      return {
        ...prev,
        patients: prev.patients.filter((p) => p.id !== id),
        activity_log: appendActivity(
          prev.activity_log,
          'Patient record removed',
          `${getFullName(target)} (${target?.mrn || ''}) removed`,
          'patient'
        ),
      };
    });
  }, []);

  // Combined atomic workflow: Register New Patient + Book Appointment in ONE step
  const registerPatientAndBookAppointment = useCallback(
    ({ patientData, appointmentData }) => {
      const prev = dbRef.current;
      const nameStr = (patientData.full_name || '').trim();
      const parts = nameStr.split(/\s+/);

      const newPatient = {
        ...patientData,
        id: generateId('pat'),
        mrn: generateMRN(prev.patients.length),
        full_name: nameStr,
        first_name: parts[0] || nameStr,
        last_name: parts.slice(1).join(' '),
        allergies: patientData.allergies?.trim() || 'None known',
        medical_history: patientData.medical_history?.trim() || 'None reported',
        insurance_provider: patientData.insurance_provider?.trim() || 'Self Pay',
        registration_date: getTodayISO(),
        status: 'active',
        created_at: new Date().toISOString(),
      };

      const doctor = prev.doctors.find((d) => d.id === appointmentData.doctor_id);
      const aptDate = appointmentData.appointment_date || getTodayISO();
      const token = generateUniqueDailyToken(prev.appointments, aptDate);
      const year = new Date().getFullYear();

      const newAppointment = {
        id: generateId('apt'),
        appointment_code: `APT-${year}-${String(prev.appointments.length + 1).padStart(4, '0')}`,
        token_number: token,
        patient_id: newPatient.id,
        doctor_id: appointmentData.doctor_id,
        appointment_date: aptDate,
        time_slot: appointmentData.time_slot,
        reason: appointmentData.reason?.trim() || 'General Consultation',
        consultation_fee:
          Number(appointmentData.consultation_fee) || doctor?.consultation_fee || 0,
        status: APPOINTMENT_STATUS.ONGOING,
        checked_in_at: aptDate === getTodayISO() ? new Date().toISOString() : null,
        created_at: new Date().toISOString(),
      };

      const next = {
        ...prev,
        patients: [newPatient, ...prev.patients],
        appointments: [newAppointment, ...prev.appointments],
        activity_log: appendActivity(
          prev.activity_log,
          'Patient registered & booked',
          `${newPatient.full_name} (${newPatient.mrn}) · Token ${token} · ${doctor?.full_name || 'Doctor'}`,
          'queue'
        ),
      };
      dbRef.current = next;
      setDb(next);
      return { patient: newPatient, appointment: newAppointment, doctor };
    },
    []
  );

  // Book appointment for an existing patient (never duplicates patient record)
  const bookAppointment = useCallback((payload) => {
    const prev = dbRef.current;
    const doctor = prev.doctors.find((d) => d.id === payload.doctor_id);
    const patient = prev.patients.find((p) => p.id === payload.patient_id);
    const aptDate = payload.appointment_date || getTodayISO();
    const token = generateUniqueDailyToken(prev.appointments, aptDate);
    const year = new Date().getFullYear();

    const created = {
      id: generateId('apt'),
      appointment_code: `APT-${year}-${String(prev.appointments.length + 1).padStart(4, '0')}`,
      token_number: token,
      patient_id: payload.patient_id,
      doctor_id: payload.doctor_id,
      appointment_date: aptDate,
      time_slot: payload.time_slot,
      reason: payload.reason?.trim() || 'Follow-up Consultation',
      consultation_fee:
        Number(payload.consultation_fee) || doctor?.consultation_fee || 0,
      status: APPOINTMENT_STATUS.ONGOING,
      checked_in_at: aptDate === getTodayISO() ? new Date().toISOString() : null,
      created_at: new Date().toISOString(),
    };

    const next = {
      ...prev,
      appointments: [created, ...prev.appointments],
      activity_log: appendActivity(
        prev.activity_log,
        'Appointment booked',
        `${getFullName(patient)} · Token ${token} · ${doctor?.full_name || 'Doctor'}`,
        'queue'
      ),
    };
    dbRef.current = next;
    setDb(next);
    return created;
  }, []);

  // Centralized status update (ONGOING <-> COMPLETED)
  const updateAppointmentStatus = useCallback((id, status, extra = {}) => {
    const normalized = normalizeAppointmentStatus(status);
    const prev = dbRef.current;
    const apt = prev.appointments.find((a) => a.id === id);
    if (!apt) return null;
    const patient = prev.patients.find((p) => p.id === apt.patient_id);
    const updated = {
      ...apt,
      ...extra,
      status: normalized,
      completed_at:
        normalized === APPOINTMENT_STATUS.COMPLETED
          ? new Date().toISOString()
          : null,
      updated_at: new Date().toISOString(),
    };
    const next = {
      ...prev,
      appointments: prev.appointments.map((a) => (a.id === id ? updated : a)),
      activity_log: appendActivity(
        prev.activity_log,
        normalized === APPOINTMENT_STATUS.COMPLETED
          ? 'Patient marked Completed'
          : 'Patient marked Ongoing',
        `${getFullName(patient)} (${apt.token_number})`,
        'queue'
      ),
    };
    dbRef.current = next;
    setDb(next);
    return updated;
  }, []);

  const updateAppointment = useCallback((id, updates) => {
    setDb((prev) => ({
      ...prev,
      appointments: prev.appointments.map((a) =>
        a.id === id ? { ...a, ...updates, updated_at: new Date().toISOString() } : a
      ),
    }));
  }, []);

  const rescheduleAppointment = useCallback((id, updates) => {
    setDb((prev) => ({
      ...prev,
      appointments: prev.appointments.map((a) =>
        a.id === id ? { ...a, ...updates, status: APPOINTMENT_STATUS.ONGOING } : a
      ),
    }));
  }, []);

  // Backward-compatible wrapper
  const checkInAppointment = useCallback(
    (id) => {
      const updated = updateAppointmentStatus(id, APPOINTMENT_STATUS.ONGOING, {
        checked_in_at: new Date().toISOString(),
      });
      return updated ? { ok: true, appointment: updated } : { ok: false, error: 'Not found' };
    },
    [updateAppointmentStatus]
  );

  // Doctor Management (single centralized source for Reception & Doctor portals)
  const addDoctor = useCallback((payload) => {
    const prev = dbRef.current;
    const doctorId = generateId('doc');
    const userId = generateId('usr_doc');
    const email = (payload.email || `${doctorId}@smartcare.com`).trim().toLowerCase();

    const newDoctor = {
      id: doctorId,
      user_id: userId,
      full_name: payload.full_name.trim().startsWith('Dr.')
        ? payload.full_name.trim()
        : `Dr. ${payload.full_name.trim()}`,
      specialization: payload.specialization.trim(),
      department: payload.department || payload.specialization.trim(),
      qualification: payload.qualification?.trim() || 'MBBS, MD',
      experience_years: Number(payload.experience_years || 5),
      room_number: payload.room_number?.trim() || `OPD-${100 + prev.doctors.length + 1}`,
      consultation_fee: Math.max(0, Number(payload.consultation_fee || 800)),
      phone: payload.phone?.trim() || '',
      email,
      availability: payload.availability || DOCTOR_AVAILABILITY.AVAILABLE,
      status: payload.status || 'active',
      slot_duration_minutes: Number(payload.slot_duration_minutes || 20),
      schedule: [
        { day: 'Monday', start: '09:00', end: '17:00', active: true },
        { day: 'Tuesday', start: '09:00', end: '17:00', active: true },
        { day: 'Wednesday', start: '09:00', end: '17:00', active: true },
        { day: 'Thursday', start: '09:00', end: '17:00', active: true },
        { day: 'Friday', start: '09:00', end: '17:00', active: true },
        { day: 'Saturday', start: '10:00', end: '14:00', active: true },
        { day: 'Sunday', start: '', end: '', active: false },
      ],
    };

    const existingUser = prev.users.find((u) => u.email.toLowerCase() === email);
    const nextUsers = existingUser
      ? prev.users
      : [
          ...prev.users,
          {
            id: userId,
            full_name: newDoctor.full_name,
            email,
            password: payload.password || 'doctor123',
            role: USER_ROLES.DOCTOR,
            doctor_id: doctorId,
            department: newDoctor.department,
            phone: newDoctor.phone,
            employee_code: `EMP-DOC-0${prev.doctors.length + 1}`,
            status: newDoctor.status,
            created_at: new Date().toISOString(),
          },
        ];

    const next = {
      ...prev,
      doctors: [...prev.doctors, newDoctor],
      users: nextUsers,
      activity_log: appendActivity(
        prev.activity_log,
        'Doctor profile added',
        `${newDoctor.full_name} (${newDoctor.department}) added to clinic roster`,
        'doctor'
      ),
    };
    dbRef.current = next;
    setDb(next);
    return newDoctor;
  }, []);

  const updateDoctor = useCallback((id, updates) => {
    const prev = dbRef.current;
    const next = {
      ...prev,
      doctors: prev.doctors.map((d) =>
        d.id === id
          ? {
              ...d,
              ...updates,
              consultation_fee:
                updates.consultation_fee !== undefined
                  ? Number(updates.consultation_fee)
                  : d.consultation_fee,
            }
          : d
      ),
      users: prev.users.map((u) =>
        u.doctor_id === id
          ? {
              ...u,
              full_name: updates.full_name ?? u.full_name,
              department: updates.department ?? u.department,
              phone: updates.phone ?? u.phone,
              status: updates.status ?? u.status,
            }
          : u
      ),
      activity_log: appendActivity(
        prev.activity_log,
        'Doctor profile updated',
        `${updates.full_name || 'Doctor'} updated`,
        'doctor'
      ),
    };
    dbRef.current = next;
    setDb(next);
  }, []);

  const toggleDoctorStatus = useCallback((id) => {
    const prev = dbRef.current;
    const target = prev.doctors.find((d) => d.id === id);
    if (!target) return null;
    const nextStatus = (target.status || 'active') === 'active' ? 'inactive' : 'active';
    const next = {
      ...prev,
      doctors: prev.doctors.map((d) =>
        d.id === id ? { ...d, status: nextStatus } : d
      ),
      users: prev.users.map((u) =>
        u.doctor_id === id ? { ...u, status: nextStatus } : u
      ),
      activity_log: appendActivity(
        prev.activity_log,
        nextStatus === 'active' ? 'Doctor activated' : 'Doctor deactivated',
        `${target.full_name} is now ${nextStatus}`,
        'doctor'
      ),
    };
    dbRef.current = next;
    setDb(next);
    return nextStatus;
  }, []);

  const updateDoctorAvailability = useCallback((doctorId, availability) => {
    setDb((prev) => ({
      ...prev,
      doctors: prev.doctors.map((d) =>
        d.id === doctorId ? { ...d, availability } : d
      ),
    }));
  }, []);

  const updateDoctorSchedule = useCallback((doctorId, schedule, slotDuration) => {
    setDb((prev) => ({
      ...prev,
      doctors: prev.doctors.map((d) =>
        d.id === doctorId
          ? {
              ...d,
              schedule,
              slot_duration_minutes: slotDuration ?? d.slot_duration_minutes,
            }
          : d
      ),
    }));
  }, []);

  // Unified Consultation + Diagnosis + Prescription save
  const saveConsultation = useCallback(
    ({
      appointment_id,
      patient_id,
      doctor_id,
      vitals,
      chief_complaint,
      symptoms,
      clinical_examination,
      diagnosis,
      clinical_notes,
      treatment_plan,
      lab_tests,
      follow_up_advice,
      follow_up_date,
      medications,
      general_instructions,
      status = 'saved', // 'saved' | 'completed' | 'draft'
    }) => {
      const prev = dbRef.current;
      const patient = prev.patients.find((p) => p.id === patient_id);
      const doctor = prev.doctors.find((d) => d.id === doctor_id);
      const nowISO = new Date().toISOString();

      const existingCon = prev.consultations.find(
        (c) => appointment_id && c.appointment_id === appointment_id
      );

      const savedConsultation = existingCon
        ? {
            ...existingCon,
            vitals: vitals || existingCon.vitals,
            chief_complaint: chief_complaint ?? existingCon.chief_complaint,
            symptoms: symptoms ?? existingCon.symptoms,
            clinical_examination: clinical_examination ?? existingCon.clinical_examination,
            diagnosis: diagnosis ?? existingCon.diagnosis,
            clinical_notes: clinical_notes ?? existingCon.clinical_notes,
            treatment_plan: treatment_plan ?? existingCon.treatment_plan,
            lab_tests: lab_tests ?? existingCon.lab_tests,
            follow_up_advice: follow_up_advice ?? existingCon.follow_up_advice,
            follow_up_date: follow_up_date ?? existingCon.follow_up_date,
            status: status === 'completed' ? 'completed' : 'ongoing',
            updated_at: nowISO,
          }
        : {
            id: generateId('con'),
            appointment_id: appointment_id || null,
            patient_id,
            doctor_id,
            consultation_date: getTodayISO(),
            vitals: vitals || {},
            chief_complaint: chief_complaint || '',
            symptoms: symptoms || '',
            clinical_examination: clinical_examination || '',
            diagnosis: diagnosis || '',
            clinical_notes: clinical_notes || '',
            treatment_plan: treatment_plan || '',
            lab_tests: lab_tests || '',
            follow_up_advice: follow_up_advice || '',
            follow_up_date: follow_up_date || '',
            status: status === 'completed' ? 'completed' : 'ongoing',
            created_at: nowISO,
          };

      const consultations = existingCon
        ? prev.consultations.map((c) =>
            c.id === existingCon.id ? savedConsultation : c
          )
        : [savedConsultation, ...prev.consultations];

      // Save/update linked prescription whenever medicines are provided
      let prescriptions = prev.prescriptions;
      let savedRx = null;
      const validMeds = (medications || []).filter((m) => m.name?.trim());
      if (validMeds.length > 0) {
        const existingRx = prev.prescriptions.find(
          (r) =>
            r.consultation_id === savedConsultation.id ||
            (appointment_id && r.appointment_id === appointment_id)
        );
        savedRx = existingRx
          ? {
              ...existingRx,
              diagnosis: savedConsultation.diagnosis,
              medications: validMeds,
              general_instructions: general_instructions ?? existingRx.general_instructions,
              follow_up_advice: savedConsultation.follow_up_advice,
              status: status === 'completed' ? 'issued' : 'draft',
              issued_at: nowISO,
            }
          : {
              id: generateId('rx'),
              rx_number: `RX-${new Date().getFullYear()}-${String(401 + prev.prescriptions.length).padStart(4, '0')}`,
              consultation_id: savedConsultation.id,
              appointment_id: appointment_id || null,
              patient_id,
              doctor_id,
              diagnosis: savedConsultation.diagnosis,
              medications: validMeds,
              general_instructions: general_instructions || '',
              follow_up_advice: savedConsultation.follow_up_advice,
              status: status === 'completed' ? 'issued' : 'draft',
              issued_at: nowISO,
            };
        prescriptions = existingRx
          ? prev.prescriptions.map((r) => (r.id === existingRx.id ? savedRx : r))
          : [savedRx, ...prev.prescriptions];
      }

      // Sync shared appointment status cleanly
      const appointments = appointment_id
        ? prev.appointments.map((a) =>
            a.id === appointment_id
              ? {
                  ...a,
                  status:
                    status === 'completed'
                      ? APPOINTMENT_STATUS.COMPLETED
                      : APPOINTMENT_STATUS.ONGOING,
                  completed_at: status === 'completed' ? nowISO : a.completed_at,
                }
              : a
          )
        : prev.appointments;

      const next = {
        ...prev,
        consultations,
        prescriptions,
        appointments,
        activity_log: appendActivity(
          prev.activity_log,
          status === 'completed' ? 'Consultation completed' : 'Consultation saved',
          `${doctor?.full_name || 'Doctor'} — ${getFullName(patient)}`,
          'consultation'
        ),
      };
      dbRef.current = next;
      setDb(next);
      return { consultation: savedConsultation, prescription: savedRx };
    },
    []
  );

  const savePrescription = useCallback((payload) => {
    const prev = dbRef.current;
    const nowISO = new Date().toISOString();
    const patient = prev.patients.find((p) => p.id === payload.patient_id);
    const existing = payload.id
      ? prev.prescriptions.find((r) => r.id === payload.id)
      : null;
    const saved = existing
      ? { ...existing, ...payload, updated_at: nowISO }
      : {
          ...payload,
          id: generateId('rx'),
          rx_number: `RX-${new Date().getFullYear()}-${String(401 + prev.prescriptions.length).padStart(4, '0')}`,
          status: payload.status || 'issued',
          issued_at: nowISO,
        };
    const next = {
      ...prev,
      prescriptions: existing
        ? prev.prescriptions.map((r) => (r.id === existing.id ? saved : r))
        : [saved, ...prev.prescriptions],
      activity_log: appendActivity(
        prev.activity_log,
        'Prescription saved',
        `${saved.rx_number} for ${getFullName(patient)}`,
        'consultation'
      ),
    };
    dbRef.current = next;
    setDb(next);
    return saved;
  }, []);

  // Billing actions (preserved & unchanged contract)
  const createInvoice = useCallback((payload) => {
    const prev = dbRef.current;
    const patient = prev.patients.find((p) => p.id === payload.patient_id);
    const subtotal = (payload.items || []).reduce(
      (sum, item) => sum + Number(item.quantity || 1) * Number(item.unit_price || 0),
      0
    );
    const discount = Math.max(0, Number(payload.discount || 0));
    const taxable = Math.max(0, subtotal - discount);
    const taxRate = payload.apply_tax ? DEFAULT_TAX_RATE : 0;
    const tax = Math.round(taxable * taxRate);
    const total_amount = taxable + tax;
    const status = payload.status || INVOICE_STATUS.PENDING;
    const paid_amount =
      status === INVOICE_STATUS.PAID
        ? total_amount
        : Math.max(0, Number(payload.paid_amount || 0));

    const created = {
      id: generateId('inv'),
      invoice_number: generateInvoiceNumber(prev.invoices.length),
      patient_id: payload.patient_id,
      appointment_id: payload.appointment_id || null,
      doctor_id: payload.doctor_id || null,
      issued_date: getTodayISO(),
      items: payload.items,
      subtotal,
      discount,
      tax,
      total_amount,
      paid_amount,
      payment_method: payload.payment_method || PAYMENT_METHODS.CASH,
      status,
      notes: payload.notes || '',
      created_at: new Date().toISOString(),
    };

    const next = {
      ...prev,
      invoices: [created, ...prev.invoices],
      activity_log: appendActivity(
        prev.activity_log,
        'Invoice created',
        `${created.invoice_number} for ${getFullName(patient)} (${status.toUpperCase()})`,
        'billing'
      ),
    };
    dbRef.current = next;
    setDb(next);
    return created;
  }, []);

  const updateInvoiceStatus = useCallback((invoiceId, status, paymentMethod) => {
    setDb((prev) => {
      const inv = prev.invoices.find((i) => i.id === invoiceId);
      if (!inv) return prev;
      return {
        ...prev,
        invoices: prev.invoices.map((i) =>
          i.id === invoiceId
            ? {
                ...i,
                status,
                paid_amount: status === INVOICE_STATUS.PAID ? i.total_amount : 0,
                payment_method: paymentMethod || i.payment_method,
              }
            : i
        ),
        activity_log: appendActivity(
          prev.activity_log,
          `Invoice ${status.toUpperCase()}`,
          `${inv.invoice_number} marked as ${status.toUpperCase()}`,
          'billing'
        ),
      };
    });
  }, []);

  const recordInvoicePayment = useCallback((invoiceId, amountInINR, paymentMethod) => {
    setDb((prev) => ({
      ...prev,
      invoices: prev.invoices.map((i) => {
        if (i.id !== invoiceId) return i;
        const nextPaid = Math.min(
          i.total_amount,
          Number(i.paid_amount || 0) + Math.max(0, Number(amountInINR || 0))
        );
        return {
          ...i,
          paid_amount: nextPaid,
          payment_method: paymentMethod || i.payment_method,
          status: nextPaid >= i.total_amount ? INVOICE_STATUS.PAID : INVOICE_STATUS.PENDING,
        };
      }),
    }));
  }, []);

  const voidInvoice = useCallback((invoiceId) => {
    setDb((prev) => ({
      ...prev,
      invoices: prev.invoices.map((i) =>
        i.id === invoiceId ? { ...i, status: INVOICE_STATUS.VOID } : i
      ),
    }));
  }, []);

  // Lab Orders & Follow-ups (kept for patient history compatibility)
  const createLabOrder = useCallback((payload) => {
    const prev = dbRef.current;
    const created = {
      ...payload,
      id: generateId('lab'),
      order_number: `LAB-${new Date().getFullYear()}-${String(201 + (prev.lab_orders?.length || 0)).padStart(4, '0')}`,
      status: 'ordered',
      ordered_date: payload.ordered_date || getTodayISO(),
      result_summary: '',
    };
    const next = { ...prev, lab_orders: [created, ...(prev.lab_orders || [])] };
    dbRef.current = next;
    setDb(next);
    return created;
  }, []);

  const updateLabOrder = useCallback((orderId, updates) => {
    setDb((prev) => ({
      ...prev,
      lab_orders: (prev.lab_orders || []).map((o) =>
        o.id === orderId ? { ...o, ...updates } : o
      ),
    }));
  }, []);

  const createFollowUp = useCallback((payload) => {
    const prev = dbRef.current;
    const created = {
      ...payload,
      id: generateId('fu'),
      status: 'scheduled',
      created_at: new Date().toISOString(),
    };
    const next = { ...prev, follow_ups: [created, ...(prev.follow_ups || [])] };
    dbRef.current = next;
    setDb(next);
    return created;
  }, []);

  const updateFollowUpStatus = useCallback((id, status) => {
    setDb((prev) => ({
      ...prev,
      follow_ups: (prev.follow_ups || []).map((f) =>
        f.id === id ? { ...f, status } : f
      ),
    }));
  }, []);

  const resetDemoData = useCallback(() => {
    const fresh = createSeedDatabase();
    dbRef.current = fresh;
    setDb(fresh);
    localStorage.setItem(STORAGE_KEYS.DB_STATE, JSON.stringify(fresh));
  }, []);

  const value = {
    db,
    users: db.users,
    doctors: db.doctors,
    activeDoctors,
    patients: db.patients,
    appointments: db.appointments,
    consultations: db.consultations,
    prescriptions: db.prescriptions,
    invoices: db.invoices,
    labOrders: db.lab_orders || [],
    followUps: db.follow_ups || [],
    activityLog: db.activity_log,
    patientMap,
    doctorMap,
    currency,
    setCurrency,
    formatMoney,
    // Centralized queries
    getAppointmentsByDoctor,
    getTodaysAppointments,
    getOngoingPatients,
    getCompletedPatients,
    // Actions
    registerPatient,
    updatePatient,
    deletePatient,
    registerPatientAndBookAppointment,
    bookAppointment,
    checkInAppointment,
    updateAppointment,
    updateAppointmentStatus,
    rescheduleAppointment,
    addDoctor,
    updateDoctor,
    toggleDoctorStatus,
    updateDoctorAvailability,
    updateDoctorSchedule,
    saveConsultation,
    savePrescription,
    createInvoice,
    updateInvoiceStatus,
    recordInvoicePayment,
    voidInvoice,
    createLabOrder,
    updateLabOrder,
    createFollowUp,
    updateFollowUpStatus,
    resetDemoData,
  };

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData() {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error('useAppData must be used within AppDataProvider');
  return ctx;
}
