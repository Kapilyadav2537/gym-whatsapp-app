export const VERTICALS = {
  gym: {
    id: 'gym',
    productName: 'IronPulse',
    label: 'Gym & Fitness Center',
    shortLabel: 'Gym',
    tagline: 'Automated WhatsApp renewals, UPI payment links & member tracking for independent gyms.',
    icon: 'dumbbell',
    theme: {
      primary: '#4f46e5',
      primaryDark: '#4338ca',
      accent: '#10b981',
      softBg: '#eef2ff',
    },
    terms: {
      member: 'Member',
      members: 'Members',
      membership: 'Membership',
      plan: 'Plan',
      plans: 'Plans',
      customField: 'Batch / Trainer',
      customFieldPlaceholder: 'e.g. Morning 6AM / Coach Amit',
      expiry: 'Expiry',
      renew: 'Renew Membership',
      dashboardTitle: 'Gym Owner Dashboard',
      defaultBusinessName: 'IronPulse Fitness',
    },
    whatsapp: {
      welcomeBody: (name, biz) =>
        `Hi ${name}! Welcome to ${biz}. Choose an option below:`,
      buttons: [
        { id: 'SHOW_PLANS', title: 'Choose / Switch Plan' },
        { id: 'RENEW', title: 'Renew Membership' },
        { id: 'STATUS', title: 'My Status' },
      ],
      listButton: 'Choose Plan',
      listSection: 'Gym Memberships',
      listIntro:
        'Select a membership plan below to get your instant UPI payment link:',
      noPlanPrompt: 'You do not have an active plan yet. Pick one below:',
      paymentConfirmed: (biz, planName, endDate) =>
        `Payment confirmed at ${biz}! Your *${planName}* membership is now active until *${endDate}*.`,
      cancelPrompt:
        'Are you sure you want to turn off renewal reminders? You keep full access until your expiry date.',
      reminderTemplateName: 'gym_due_reminder',
      reminderTemplateCopy:
        'Hi {{1}}, your {{2}} membership expires on {{3}}. Please renew online using this secure payment link: {{4}} Reply if you need help or already paid in cash.',
    },
    defaultPlans: [
      { name: 'Monthly Basic', duration_days: 30, price_inr: 1499, perks: 'Gym floor + Locker access' },
      { name: 'Quarterly Pro', duration_days: 90, price_inr: 3999, perks: 'Gym + Group classes + 1 PT session' },
      { name: 'Half-Yearly Elite', duration_days: 180, price_inr: 6999, perks: 'All access + Steam & Diet plan' },
      { name: 'Annual VIP', duration_days: 365, price_inr: 11999, perks: 'All access + 4 PT sessions + Guest pass' },
    ],
    suggestedPricing: {
      setupFeeInr: 3999,
      monthlyInr: 799,
      annualInr: 8000,
    },
  },

  coaching: {
    id: 'coaching',
    productName: 'ScholarPing',
    label: 'Coaching & Tuition Center',
    shortLabel: 'Coaching',
    tagline: 'Stop chasing parents for monthly fees. Automate fee reminders & instant WhatsApp receipts.',
    icon: 'graduation-cap',
    theme: {
      primary: '#2563eb',
      primaryDark: '#1d4ed8',
      accent: '#059669',
      softBg: '#eff6ff',
    },
    terms: {
      member: 'Student',
      members: 'Students',
      membership: 'Enrollment',
      plan: 'Course / Fee Plan',
      plans: 'Fee Plans',
      customField: 'Batch / Class',
      customFieldPlaceholder: 'e.g. Class 12 PCM - Morning',
      expiry: 'Fee Due Date',
      renew: 'Pay Course Fee',
      dashboardTitle: 'Coaching Fee Dashboard',
      defaultBusinessName: 'Apex Scholars Academy',
    },
    whatsapp: {
      welcomeBody: (name, biz) =>
        `Hi ${name}! Welcome to ${biz}. How can we help today?`,
      buttons: [
        { id: 'SHOW_PLANS', title: 'View Fee Plans' },
        { id: 'RENEW', title: 'Pay Fee Now' },
        { id: 'STATUS', title: 'Fee Status' },
      ],
      listButton: 'Select Batch',
      listSection: 'Available Fee Plans',
      listIntro:
        'Select your course or fee plan below to receive an instant UPI payment link:',
      noPlanPrompt: 'No active batch enrollment found yet. Pick a fee plan below:',
      paymentConfirmed: (biz, planName, endDate) =>
        `Fee payment received at ${biz}! *${planName}* is confirmed until *${endDate}*. Thank you!`,
      cancelPrompt:
        'Are you sure you want to pause renewal reminders for this batch? Current access stays valid until the due date.',
      reminderTemplateName: 'coaching_fee_reminder',
      reminderTemplateCopy:
        'Hi {{1}}, the fee for {{2}} is due on {{3}}. Pay securely online using this link: {{4}} Reply if you have already paid by cash or bank transfer.',
    },
    defaultPlans: [
      { name: 'Monthly Tuition', duration_days: 30, price_inr: 2000, perks: 'Regular classes + Weekly test' },
      { name: 'Quarterly Batch', duration_days: 90, price_inr: 5500, perks: 'All classes + Printed notes + Doubts' },
      { name: 'Half-Yearly Test Series', duration_days: 180, price_inr: 9999, perks: 'Full syllabus + Mock tests + Mentoring' },
      { name: 'Annual Foundation', duration_days: 365, price_inr: 18000, perks: 'Complete year + Parent progress reports' },
    ],
    suggestedPricing: {
      setupFeeInr: 4999,
      monthlyInr: 999,
      annualInr: 9999,
    },
  },

  studio: {
    id: 'studio',
    productName: 'RhythmDesk',
    label: 'Yoga, Dance & Martial Arts Studio',
    shortLabel: 'Studio',
    tagline: 'Keep batches full with effortless pass renewals, reminders & WhatsApp booking menus.',
    icon: 'sparkles',
    theme: {
      primary: '#7c3aed',
      primaryDark: '#6d28d9',
      accent: '#ec4899',
      softBg: '#f5f3ff',
    },
    terms: {
      member: 'Student',
      members: 'Students',
      membership: 'Class Pass',
      plan: 'Pass',
      plans: 'Class Passes',
      customField: 'Style / Slot',
      customFieldPlaceholder: 'e.g. Hatha Yoga 7AM / Zumba',
      expiry: 'Pass Expiry',
      renew: 'Renew Pass',
      dashboardTitle: 'Studio Pass Dashboard',
      defaultBusinessName: 'Prana Flow Studio',
    },
    whatsapp: {
      welcomeBody: (name, biz) =>
        `Namaste ${name}! Welcome to ${biz}. Pick an option below:`,
      buttons: [
        { id: 'SHOW_PLANS', title: 'Browse Class Passes' },
        { id: 'RENEW', title: 'Renew My Pass' },
        { id: 'STATUS', title: 'My Pass Status' },
      ],
      listButton: 'Select Pass',
      listSection: 'Studio Class Passes',
      listIntro:
        'Choose your preferred class pass below to get a secure UPI payment link:',
      noPlanPrompt: 'You do not have an active class pass yet. Choose one below:',
      paymentConfirmed: (biz, planName, endDate) =>
        `Payment confirmed at ${biz}! Your *${planName}* pass is active until *${endDate}*. See you in class!`,
      cancelPrompt:
        'Pause renewal reminders for your class pass? You can keep attending until your expiry date.',
      reminderTemplateName: 'studio_pass_reminder',
      reminderTemplateCopy:
        'Hi {{1}}, your {{2}} pass expires on {{3}}. Renew quickly using this secure payment link: {{4}} Reply if you need help or already paid at the studio.',
    },
    defaultPlans: [
      { name: 'Flex Monthly Pass', duration_days: 30, price_inr: 1800, perks: '12 sessions per month' },
      { name: 'Unlimited Monthly', duration_days: 30, price_inr: 2499, perks: 'Unlimited group classes' },
      { name: 'Quarterly Flow', duration_days: 90, price_inr: 6499, perks: 'Unlimited classes + 1 workshop' },
      { name: 'Annual Studio VIP', duration_days: 365, price_inr: 19999, perks: 'All access + Guest passes' },
    ],
    suggestedPricing: {
      setupFeeInr: 3499,
      monthlyInr: 799,
      annualInr: 8000,
    },
  },

  pg_hostel: {
    id: 'pg_hostel',
    productName: 'StayCollect',
    label: 'PG, Hostel & Co-Living',
    shortLabel: 'PG / Hostel',
    tagline: 'Automated monthly rent collection, UPI payment links & instant receipts for PG owners.',
    icon: 'home',
    theme: {
      primary: '#0f766e',
      primaryDark: '#115e59',
      accent: '#f59e0b',
      softBg: '#f0fdfa',
    },
    terms: {
      member: 'Resident',
      members: 'Residents',
      membership: 'Tenancy',
      plan: 'Room Plan',
      plans: 'Room Plans',
      customField: 'Room / Bed No',
      customFieldPlaceholder: 'e.g. Room 204 - Bed A',
      expiry: 'Rent Due Date',
      renew: 'Pay Monthly Rent',
      dashboardTitle: 'PG Rent Dashboard',
      defaultBusinessName: 'ComfortStay PG',
    },
    whatsapp: {
      welcomeBody: (name, biz) =>
        `Hi ${name}! Welcome to ${biz}. Select an option below:`,
      buttons: [
        { id: 'SHOW_PLANS', title: 'Room & Mess Plans' },
        { id: 'RENEW', title: 'Pay Monthly Rent' },
        { id: 'STATUS', title: 'Rent Status' },
      ],
      listButton: 'Choose Plan',
      listSection: 'Room & Mess Tariffs',
      listIntro:
        'Select your room or mess plan below to get an instant UPI payment link:',
      noPlanPrompt: 'No active room plan assigned yet. Choose a plan below:',
      paymentConfirmed: (biz, planName, endDate) =>
        `Rent received at ${biz}! Your *${planName}* is paid until *${endDate}*. Thank you!`,
      cancelPrompt:
        'Turn off monthly rent reminders? Your current stay period remains recorded until the due date.',
      reminderTemplateName: 'pg_rent_reminder',
      reminderTemplateCopy:
        'Hi {{1}}, your {{2}} rent is due on {{3}}. Please pay securely online using this link: {{4}} Reply if you have already paid in cash or need support.',
    },
    defaultPlans: [
      { name: 'Monthly Mess Add-on', duration_days: 30, price_inr: 3500, perks: 'Breakfast, lunch & dinner' },
      { name: 'Triple Sharing Room', duration_days: 30, price_inr: 6500, perks: 'Wi-Fi + Housekeeping + Power backup' },
      { name: 'Double Sharing AC', duration_days: 30, price_inr: 8500, perks: 'AC + Wi-Fi + Laundry + Meals' },
      { name: 'Single Room AC', duration_days: 30, price_inr: 13500, perks: 'Private AC room + All amenities' },
    ],
    suggestedPricing: {
      setupFeeInr: 4999,
      monthlyInr: 999,
      annualInr: 10000,
    },
  },

  salon_spa: {
    id: 'salon_spa',
    productName: 'GlowLoop',
    label: 'Salon, Spa & Grooming',
    shortLabel: 'Salon & Spa',
    tagline: 'Turn walk-ins into recurring monthly members with WhatsApp loyalty packages & renewals.',
    icon: 'scissors',
    theme: {
      primary: '#be185d',
      primaryDark: '#9d174d',
      accent: '#d97706',
      softBg: '#fdf2f8',
    },
    terms: {
      member: 'Client',
      members: 'Clients',
      membership: 'Package',
      plan: 'Care Package',
      plans: 'Packages',
      customField: 'Stylist / Preference',
      customFieldPlaceholder: 'e.g. Hair + Beard / Stylist Neha',
      expiry: 'Valid Until',
      renew: 'Renew Package',
      dashboardTitle: 'Salon Membership Dashboard',
      defaultBusinessName: 'Velvet Glow Studio',
    },
    whatsapp: {
      welcomeBody: (name, biz) =>
        `Hi ${name}! Welcome to ${biz}. Choose an option below:`,
      buttons: [
        { id: 'SHOW_PLANS', title: 'View Care Packages' },
        { id: 'RENEW', title: 'Renew Package' },
        { id: 'STATUS', title: 'My Package Status' },
      ],
      listButton: 'Select Package',
      listSection: 'Membership Packages',
      listIntro:
        'Pick a grooming or spa package below to receive your instant UPI payment link:',
      noPlanPrompt: 'You do not have an active care package yet. Pick one below:',
      paymentConfirmed: (biz, planName, endDate) =>
        `Payment confirmed at ${biz}! Your *${planName}* package is active until *${endDate}*.`,
      cancelPrompt:
        'Pause renewal reminders for your package? Existing benefits stay valid until your expiry date.',
      reminderTemplateName: 'salon_package_reminder',
      reminderTemplateCopy:
        'Hi {{1}}, your {{2}} package expires on {{3}}. Renew easily using this secure payment link: {{4}} Reply if you need help or paid at the front desk.',
    },
    defaultPlans: [
      { name: 'Monthly Grooming', duration_days: 30, price_inr: 1299, perks: 'Haircut + Beard/Cleanup + Head massage' },
      { name: 'Quarterly Glow Club', duration_days: 90, price_inr: 3499, perks: 'Monthly sessions + 15% off products' },
      { name: 'Event Prep Bundle', duration_days: 60, price_inr: 7999, perks: '3 Facials + Hair spa + Styling' },
      { name: 'Annual VIP Lounge', duration_days: 365, price_inr: 11999, perks: 'Priority slots + Monthly grooming' },
    ],
    suggestedPricing: {
      setupFeeInr: 3999,
      monthlyInr: 899,
      annualInr: 9000,
    },
  },

  library_cowork: {
    id: 'library_cowork',
    productName: 'SeatSync',
    label: 'Study Library & Co-Working',
    shortLabel: 'Library / Cowork',
    tagline: 'Track seat shifts, auto-remind before expiry, and collect monthly desk fees on WhatsApp.',
    icon: 'book-open',
    theme: {
      primary: '#0284c7',
      primaryDark: '#0369a1',
      accent: '#10b981',
      softBg: '#f0f9ff',
    },
    terms: {
      member: 'Subscriber',
      members: 'Subscribers',
      membership: 'Seat Pass',
      plan: 'Shift Plan',
      plans: 'Shift Plans',
      customField: 'Seat / Shift',
      customFieldPlaceholder: 'e.g. Seat B-14 / Full Day AC',
      expiry: 'Seat Expiry',
      renew: 'Renew Seat Pass',
      dashboardTitle: 'Library Seat Dashboard',
      defaultBusinessName: 'FocusZone Study Library',
    },
    whatsapp: {
      welcomeBody: (name, biz) =>
        `Hi ${name}! Welcome to ${biz}. Select an option below:`,
      buttons: [
        { id: 'SHOW_PLANS', title: 'View Seat Plans' },
        { id: 'RENEW', title: 'Renew My Seat' },
        { id: 'STATUS', title: 'Seat Status' },
      ],
      listButton: 'Select Shift',
      listSection: 'Available Seat Plans',
      listIntro:
        'Select your shift or dedicated seat plan below to get an instant UPI payment link:',
      noPlanPrompt: 'No active seat pass found yet. Pick a shift plan below:',
      paymentConfirmed: (biz, planName, endDate) =>
        `Payment confirmed at ${biz}! Your *${planName}* seat pass is valid until *${endDate}*.`,
      cancelPrompt:
        'Pause seat renewal reminders? Your seat remains active until your expiry date.',
      reminderTemplateName: 'library_seat_reminder',
      reminderTemplateCopy:
        'Hi {{1}}, your {{2}} seat pass expires on {{3}}. Renew your desk online using this secure link: {{4}} Reply if you already paid at the reception desk.',
    },
    defaultPlans: [
      { name: 'Half-Day Shift', duration_days: 30, price_inr: 900, perks: '6 hours AC hall + Wi-Fi' },
      { name: 'Night Shift Pass', duration_days: 30, price_inr: 1000, perks: '8 PM – 6 AM quiet zone' },
      { name: 'Full-Day AC Seat', duration_days: 30, price_inr: 1400, perks: '12 hours + Locker + Charging' },
      { name: 'Quarterly Reserved Desk', duration_days: 90, price_inr: 3800, perks: 'Fixed seat + 24x7 access + Wi-Fi' },
    ],
    suggestedPricing: {
      setupFeeInr: 2999,
      monthlyInr: 699,
      annualInr: 7000,
    },
  },
};

export const VERTICAL_LIST = Object.values(VERTICALS);

export function getVertical(typeId) {
  if (typeId && VERTICALS[typeId]) return VERTICALS[typeId];
  return VERTICALS.gym;
}

export function getPublicVerticalSummary(typeId) {
  const v = getVertical(typeId);
  return {
    id: v.id,
    productName: v.productName,
    label: v.label,
    shortLabel: v.shortLabel,
    tagline: v.tagline,
    icon: v.icon,
    theme: v.theme,
    terms: v.terms,
    reminderTemplateName: v.whatsapp.reminderTemplateName,
    reminderTemplateCopy: v.whatsapp.reminderTemplateCopy,
    buttons: v.whatsapp.buttons.map((b) => b.title),
    suggestedPricing: v.suggestedPricing,
  };
}
