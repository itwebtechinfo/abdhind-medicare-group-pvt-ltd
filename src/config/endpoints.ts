/** Single source of truth for backend endpoint paths, grouped by domain. */
export const API_ENDPOINTS = {
  auth: {
    login: "/api/v1/auth/login",
    refresh: "/api/v1/auth/refresh",
    logout: "/api/v1/auth/logout",
    me: "/api/v1/auth/me",
    /** POST { current_password, new_password }: self-service, also replaces a temporary password. */
    changePassword: "/api/v1/auth/change-password",
  },
  /** GET: staff roles with label, description and page access (from backend PERMISSIONS). */
  roles: "/api/v1/roles",
  users: {
    /** GET: list users. POST: create a user. */
    list: "/api/v1/users",
    /** GET: user detail. PATCH: partial update. */
    detail: (id: string) => `/api/v1/users/${id}`,
    /** GET: per-tab counts for the Staff & access page. */
    stats: "/api/v1/users/stats",
    deactivate: (id: string) => `/api/v1/users/${id}/deactivate`,
    reactivate: (id: string) => `/api/v1/users/${id}/reactivate`,
    /** PATCH { role, doctor_id? }. */
    role: (id: string) => `/api/v1/users/${id}/role`,
    /** POST: new temporary password (shown once). Also "Resend invite". */
    resetPassword: (id: string) => `/api/v1/users/${id}/reset-password`,
  },
  patients: {
    /** GET: list patients. POST: create a patient. */
    list: "/api/v1/patients",
    /** GET: patient + their appointment history. PATCH: partial update. */
    detail: (id: string) => `/api/v1/patients/${id}`,
    /** GET: header subtitle + tab counts (DB-side). */
    stats: "/api/v1/patients/stats",
    /** GET: drawer Overview — visit summary, WhatsApp conversation id, recent activity. */
    overview: (id: string) => `/api/v1/patients/${id}/overview`,
    /** GET: every lab order across the patient's appointments. */
    labOrders: (id: string) => `/api/v1/patients/${id}/lab-orders`,
    /** GET: every pharmacy dispense for the patient (pharmacy:manage). */
    dispenses: (id: string) => `/api/v1/patients/${id}/dispenses`,
    /** POST: public, unauthenticated — sends a WhatsApp OTP for self-signup. */
    signupOtpRequest: "/api/v1/patients/signup/otp/request",
    /** POST: public, unauthenticated — creates the patient's account + login in one call. */
    signup: "/api/v1/patients/signup",
  },
  enquiries: {
    /** POST: public, unauthenticated — website "Quick Enquiry" callback form. */
    public: "/api/v1/public/enquiries",
    /** GET: staff list (status/search/paging) with per-status counts. */
    list: "/api/v1/enquiries",
    /** GET: one enquiry. PATCH: change status and/or add a note. */
    detail: (id: string) => `/api/v1/enquiries/${id}`,
  },
  notifications: {
    /** GET: topbar bell items (derived live) + unread count for this user. */
    list: "/api/v1/notifications",
    /** POST { keys }: mark specific items read for this user. */
    read: "/api/v1/notifications/read",
    /** POST: mark everything up to now as read for this user. */
    readAll: "/api/v1/notifications/read-all",
  },
  me: {
    /** GET: authenticated patient's own record + appointment history. `patient` is null if never booked. */
    patient: "/api/v1/me/patient",
  },
  departments: {
    /** GET: list departments. POST: create a department. */
    list: "/api/v1/departments",
  },
  doctors: {
    /** GET: list doctors. POST: create a doctor. */
    list: "/api/v1/doctors",
    /** GET: doctor detail. PATCH: partial update. */
    detail: (id: string) => `/api/v1/doctors/${id}`,
    leaves: (id: string) => `/api/v1/doctors/${id}/leaves`,
    leave: (id: string, leaveId: string) => `/api/v1/doctors/${id}/leaves/${leaveId}`,
    slots: (id: string) => `/api/v1/doctors/${id}/slots`,
    generateSlots: (id: string) => `/api/v1/doctors/${id}/slots/generate`,
  },
  appointments: {
    /** GET: list (filters: status, date, doctor_id, no_show). POST: staff books on patient's behalf. */
    list: "/api/v1/appointments",
    detail: (id: string) => `/api/v1/appointments/${id}`,
    complete: (id: string) => `/api/v1/appointments/${id}/complete`,
    arrive: (id: string) => `/api/v1/appointments/${id}/arrive`,
    cancel: (id: string) => `/api/v1/appointments/${id}/cancel`,
    auditLog: (id: string) => `/api/v1/appointments/${id}/audit-log`,
    followUp: (id: string) => `/api/v1/appointments/${id}/follow-up`,
    /** PATCH: staff-only visit notes (plan, work done, duration). */
    notes: (id: string) => `/api/v1/appointments/${id}/notes`,
    /** POST {action}: treatment fix-ups (complete / reopen / unlink / join / set_planned). */
    treatment: (id: string) => `/api/v1/appointments/${id}/treatment`,
    /** POST: cancel many + WhatsApp each patient (background job). */
    bulkCancel: "/api/v1/appointments/bulk-cancel",
    bulkCancelPreview: "/api/v1/appointments/bulk-cancel/preview",
    bulkCancelJob: (jobId: string) => `/api/v1/appointments/bulk-cancel/${jobId}`,
    dispense: (id: string) => `/api/v1/appointments/${id}/dispense`,
    labOrders: (id: string) => `/api/v1/appointments/${id}/lab-orders`,
  },
  public: {
    doctors: "/api/v1/public/doctors",
    slots: (doctorId: string) => `/api/v1/public/doctors/${doctorId}/slots`,
    otpRequest: "/api/v1/appointments/public/otp/request",
    book: "/api/v1/appointments/public",
  },
  doctorQuick: {
    pending: "/api/v1/doctor/pending",
    approve: "/api/v1/doctor/approve",
    exitHumanMode: "/api/v1/doctor/exit-human-mode",
  },
  dashboard: {
    today: "/api/v1/dashboard/today",
    /** Every dashboard card/chart in one cached response. */
    summary: "/api/v1/dashboard/summary",
    /** "Right now" strip counts — polled every 60s while visible. */
    now: "/api/v1/dashboard/now",
    /** Day-by-day visits for one month (month-bar drill-down). */
    daily: "/api/v1/dashboard/daily",
  },
  medicines: {
    /** GET: list. POST: create. */
    list: "/api/v1/medicines",
    /** PATCH: partial update. */
    detail: (id: string) => `/api/v1/medicines/${id}`,
  },
  labTests: {
    /** GET: list. POST: create. */
    list: "/api/v1/lab-tests",
    /** PATCH: partial update. */
    detail: (id: string) => `/api/v1/lab-tests/${id}`,
  },
  labOrders: {
    /** POST: multipart/form-data, fields "result_text"/"result_file". Sets status to COMPLETED. */
    result: (orderId: string) => `/api/v1/lab-orders/${orderId}/result`,
  },
  reports: {
    noShowRate: "/api/v1/reports/no-show-rate",
    doctorLoad: "/api/v1/reports/doctor-load",
    followUpConversion: "/api/v1/reports/follow-up-conversion",
  },
  feedback: {
    list: "/api/v1/feedback",
  },
  productOrders: {
    /** GET: list (query: status), newest first. Orders are created by the WhatsApp bot only. */
    list: "/api/v1/product-orders",
    /** GET: detail. PATCH: { status?, staff_note? } — forward-only status transitions. */
    detail: (id: string) => `/api/v1/product-orders/${id}`,
  },
  uploads: {
    /** POST { path } → { url } — short-lived signed URL for a private upload. */
    sign: "/api/v1/files/sign",
  },
  inbox: {
    /** GET: list page(s) + all scope/group counts (query: scope, group, q, cursor, include_users). */
    conversations: "/api/v1/inbox/conversations",
    /** GET: open a chat - header + latest messages (+ patient panel unless ?context=false); marks it read. */
    conversation: (id: string) => `/api/v1/inbox/conversations/${encodeURIComponent(id)}`,
    /** GET: the patient panel only (open the chat with ?context=false, then this). */
    context: (id: string) => `/api/v1/inbox/conversations/${encodeURIComponent(id)}/context`,
    /** GET ?before=: older history. POST (multipart): send text/template/media with client_id. */
    messages: (id: string) => `/api/v1/inbox/conversations/${encodeURIComponent(id)}/messages`,
    /** POST { text, mentions, client_id }: internal note - never sent to WhatsApp. */
    notes: (id: string) => `/api/v1/inbox/conversations/${encodeURIComponent(id)}/notes`,
    /** POST { type, ... }: assign / snooze / done / reopen / take_over / hand_back / book / send_report / ... */
    actions: (id: string) => `/api/v1/inbox/conversations/${encodeURIComponent(id)}/actions`,
    /** GET ?since=&scope=&open=: deltas - the inbox's only periodic call. */
    sync: "/api/v1/inbox/sync",
    /** GET/POST; PATCH/DELETE with an id. */
    savedReplies: "/api/v1/inbox/saved-replies",
    savedReply: (id: string) => `/api/v1/inbox/saved-replies/${id}`,
  },
  /** Free routine check-up requests (the check-up reminder's "Routine Check-up" button) - shown in the WhatsApp inbox. */
  checkups: {
    /** GET ?status=open|scheduled|closed|all&q=&phone=&limit=&skip= -> { requests, total, counts }. */
    list: "/api/v1/checkup-requests",
    /** POST { doctor_id, slot_id, notify }: book the check-up (confirmed) and optionally message the patient. */
    schedule: (id: string) => `/api/v1/checkup-requests/${id}/schedule`,
    /** POST: send (again) the booked appointment's date/time to the patient. */
    notify: (id: string) => `/api/v1/checkup-requests/${id}/notify`,
    /** POST { reason? }: open -> closed. */
    close: (id: string) => `/api/v1/checkup-requests/${id}/close`,
    /** POST: closed (or scheduled with the appointment cancelled) -> open. */
    reopen: (id: string) => `/api/v1/checkup-requests/${id}/reopen`,
  },
  whatsapp: {
    /** GET: staff action trail for a conversation. */
    auditLog: (phone: string) => `/api/v1/whatsapp/conversations/${encodeURIComponent(phone)}/audit-log`,
    /** GET: plain-text transcript download. */
    export: (phone: string) => `/api/v1/whatsapp/conversations/${encodeURIComponent(phone)}/export`,
    /** GET: local template cache (query: status). POST not here — see templatesSync. */
    templates: "/api/v1/whatsapp/templates",
    /** POST: no body, admin/system_admin only — refresh templates from Meta. */
    templatesSync: "/api/v1/whatsapp/templates/sync",
    /** GET: every built-in template the system sends, per language, with its live Meta status. */
    systemTemplates: "/api/v1/whatsapp/templates/system",
    /** POST: no body, admin/system_admin only — submits every built-in template Meta doesn't have yet. Idempotent. */
    seedSystemTemplates: "/api/v1/whatsapp/templates/seed-system-templates",
    /** GET: which template each message type sends today. PUT (admin/system_admin): switch one, e.g. to its *_v2. */
    templateNameMap: "/api/v1/whatsapp/templates/name-map",
    /** GET: Templates page list + cards in one cached response (admin/system_admin). */
    templatesOverview: "/api/v1/whatsapp/templates/overview",
    /** GET: every version x language of one row, for the drawer. */
    templateDetail: (key: string) => `/api/v1/whatsapp/templates/${encodeURIComponent(key)}/detail`,
    /** PUT {name, hidden}: move a custom template into / out of "Test & old". */
    templatesHidden: "/api/v1/whatsapp/templates/hidden",
    /** POST: create a bulk (or scheduled) template broadcast job, admin/system_admin only.
     *  GET (same URL): list broadcast jobs, newest first. */
    broadcast: "/api/v1/whatsapp/broadcast",
    /** POST: dry-run recipient resolution — count + sample only, no job created. */
    broadcastPreview: "/api/v1/whatsapp/broadcast/preview",
    /** GET: broadcast job status (poll while status is "scheduled"/"pending"/"running"). */
    broadcastJob: (jobId: string) => `/api/v1/whatsapp/broadcast/${jobId}`,
    /** POST, no body: stop a sending/scheduled/waiting broadcast; it stays paused until resumed. */
    broadcastStop: (jobId: string) => `/api/v1/whatsapp/broadcast/${jobId}/stop`,
    /** POST, no body: continue a paused broadcast from where it stopped. */
    broadcastResume: (jobId: string) => `/api/v1/whatsapp/broadcast/${jobId}/resume`,
    /** POST: multipart/form-data, admin/system_admin only — submit a new template to Meta for approval.
     *  GET (same URL): list submitted template requests, newest first. */
    templateRequests: "/api/v1/whatsapp/templates/requests",
    /** POST: no body — re-submit a SUBMIT_FAILED request using its stored fields. */
    templateRequestRetry: (requestId: string) => `/api/v1/whatsapp/templates/requests/${requestId}/retry`,
    /** GET: boolean-only WhatsApp env var status, admin/system_admin only. */
    configStatus: "/api/v1/whatsapp/config-status",
    /** GET: query `since` (epoch ms) — counts of unseen approvals/rejections/completions. */
    activitySummary: "/api/v1/whatsapp/activity-summary",
    /** GET: module-level (conversation_id: null) activity feed, newest first, capped at 30. */
    globalAuditLog: "/api/v1/whatsapp/audit-log",
  },
} as const;
