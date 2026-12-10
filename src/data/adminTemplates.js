export const SUPPORT_CATEGORIES = [
  'General PCOS Support',
  'Menstrual Cycle & Period Tracking',
  'Symptoms & Wellness Tracking',
  'Nutrition & Meal Planning',
  'Yoga & Physical Activity',
  'Water Intake & Hydration',
  'Sleep & Stress Management',
  'App Technical Issues',
  'Account & Login Support',
  'Billing & Subscription',
  'Other Questions',
];

export const WORKFLOW_STAGES = [
  'New Request',
  'Greeting Sent',
  'Understanding User Concern',
  'Information Requested',
  'Under Investigation',
  'Waiting for User',
  'Escalated to Specialist',
  'Resolved',
  'Closed',
];

export const CONVERSATION_GUIDE_STEPS = [
  { step: 1, title: 'Welcome', detail: 'Greet the user politely.' },
  { step: 2, title: 'Identify the issue', detail: 'Ask which feature or topic they need help with.' },
  { step: 3, title: 'Understand', detail: 'Ask only relevant follow-up questions.' },
  { step: 4, title: 'Assist', detail: 'Provide a clear answer or explain the steps to resolve the issue.' },
  { step: 5, title: 'Confirm', detail: 'Ask whether the solution worked.' },
  { step: 6, title: 'Close', detail: 'Thank the user and resolve the conversation when appropriate.' },
];

export function buildWelcomeTemplates(userName = 'there') {
  const safeName = String(userName || 'there').trim() || 'there';
  return [
    {
      id: 'welcome-new',
      label: 'New Conversation Welcome',
      text:
        `Hello ${safeName}! Welcome to Bloom Wellness Support. 🌸\n\n` +
        `Thank you for contacting us. I'm here to help you with your app-related questions and general wellness support.\n\n` +
        `Could you please tell me what you need help with today?`,
    },
    {
      id: 'welcome-returning',
      label: 'Returning User Welcome',
      text:
        `Hello ${safeName}! Welcome back. It's lovely to hear from you again.\n\n` +
        `How can I assist you today?`,
    },
  ];
}

export const CATEGORY_QUESTIONS = {
  'General PCOS Support': {
    guidance: 'Keep responses warm, supportive, and focused on general wellness or app guidance.',
    questions: [
      { id: 'gen-1', text: 'What would you like help with today?' },
      { id: 'gen-2', text: 'Are you looking for help using the app or general wellness information?' },
      { id: 'gen-3', text: 'Would you like us to explain any of the PCOS wellness features?' },
      { id: 'gen-4', text: "Is there anything else you'd like our support team to know?" },
    ],
  },
  'Menstrual Cycle & Period Tracking': {
    guidance: 'Do not interpret cycle records as a medical diagnosis or confirmed ovulation.',
    questions: [
      { id: 'cyc-1', text: 'Are you having trouble recording your period dates?' },
      { id: 'cyc-2', text: 'Would you like help updating your cycle history?' },
      { id: 'cyc-3', text: 'Are you experiencing an irregular cycle and need help using the tracking feature?' },
      { id: 'cyc-4', text: 'Would you like assistance understanding the cycle calendar?' },
      { id: 'cyc-5', text: 'Is there an issue with a cycle prediction displayed by the app?' },
    ],
  },
  'Symptoms & Wellness Tracking': {
    guidance: "Never request unnecessary medical details or diagnose the user's symptoms.",
    questions: [
      { id: 'sym-1', text: 'Which symptom-tracking feature would you like help with?' },
      { id: 'sym-2', text: 'Are you having difficulty adding or editing a symptom?' },
      { id: 'sym-3', text: 'Would you like help reviewing your symptom history?' },
      { id: 'sym-4', text: 'Is there a particular tracking option you cannot find?' },
    ],
  },
  'Nutrition & Meal Planning': {
    guidance: 'Do not prescribe diets or claim that a food cures PCOS.',
    questions: [
      { id: 'nut-1', text: 'Would you like help understanding your daily meal plan?' },
      { id: 'nut-2', text: 'Are you having trouble viewing meal portions or meal timings?' },
      { id: 'nut-3', text: 'Would you like assistance with the grocery checklist?' },
      { id: 'nut-4', text: 'Do you have a question about a meal or food preference?' },
    ],
  },
  'Yoga & Physical Activity': {
    guidance: 'Focus on session playback, pose instructions, and step tracking.',
    questions: [
      { id: 'yog-1', text: 'Are you having trouble opening a yoga session?' },
      { id: 'yog-2', text: 'Is a yoga instruction video not playing correctly?' },
      { id: 'yog-3', text: 'Would you like help understanding the steps of a yoga pose?' },
      { id: 'yog-4', text: 'Is the yoga instructor animation displaying incorrectly?' },
      { id: 'yog-5', text: 'Are your activity or step counts not updating?' },
    ],
  },
  'Water Intake & Hydration': {
    guidance: 'Help with hydration logs and reminder schedules.',
    questions: [
      { id: 'hyd-1', text: 'Are your water-intake records updating correctly?' },
      { id: 'hyd-2', text: 'Would you like help resetting your daily water log?' },
      { id: 'hyd-3', text: 'Are hydration reminders working properly?' },
      { id: 'hyd-4', text: 'Would you like assistance changing your reminder schedule?' },
    ],
  },
  'Sleep & Stress Management': {
    guidance: 'Focus on sleep logging, reminders, and mood/stress tracking.',
    questions: [
      { id: 'slp-1', text: 'Are you having trouble recording your sleep?' },
      { id: 'slp-2', text: 'Would you like help editing your sleep schedule?' },
      { id: 'slp-3', text: 'Are your sleep reminders working?' },
      { id: 'slp-4', text: 'Would you like help using the mood or stress tracker?' },
    ],
  },
  'App Technical Issues': {
    guidance: 'Never ask users to share passwords, OTPs, authentication tokens, or payment-card details.',
    questions: [
      { id: 'tec-1', text: 'What problem are you experiencing?' },
      { id: 'tec-2', text: 'When did you first notice this issue?' },
      { id: 'tec-3', text: 'Which device and browser are you using?' },
      { id: 'tec-4', text: 'Does the problem happen every time or occasionally?' },
      {
        id: 'tec-5',
        text: 'Could you share a screenshot without passwords, private information, or sensitive health details?',
      },
    ],
  },
  'Account & Login Support': {
    guidance: "Never request the user's password or OTP.",
    questions: [
      { id: 'acc-1', text: 'Are you unable to log in?' },
      { id: 'acc-2', text: 'Are you experiencing a password-reset issue?' },
      { id: 'acc-3', text: 'Is your registered email address accessible?' },
      { id: 'acc-4', text: 'Would you like help with account settings?' },
    ],
  },
  'Billing & Subscription': {
    guidance: 'Never request payment-card numbers, CVVs, or OTPs.',
    questions: [
      { id: 'bil-1', text: 'Which plan or billing question can I help you with today?' },
      { id: 'bil-2', text: 'Are you seeing an unexpected charge or access issue?' },
    ],
  },
  'Other Questions': {
    guidance: 'Keep responses supportive and respectful.',
    questions: [
      { id: 'oth-1', text: 'Could you share a little more about what you need help with today?' },
      { id: 'oth-2', text: 'Which part of GlowWithMe are you using right now?' },
    ],
  },
};

export const QUICK_REPLIES = [
  { id: 'qr-1', text: 'Thank you for contacting us.' },
  { id: 'qr-2', text: "I'd be happy to help." },
  { id: 'qr-3', text: 'Could you please explain the issue?' },
  { id: 'qr-4', text: 'Could you share a screenshot?' },
  { id: 'qr-5', text: 'Please try again and let me know if the issue continues.' },
  { id: 'qr-6', text: 'Your request has been forwarded to our technical team.' },
  { id: 'qr-7', text: 'We are reviewing your request.' },
  { id: 'qr-8', text: 'Your issue has been resolved.' },
  { id: 'qr-9', text: 'Is there anything else I can help you with?' },
  { id: 'qr-10', text: 'Thank you for contacting Bloom Wellness Support.' },
];

export const ESCALATION_TEMPLATES = [
  {
    id: 'esc-tech',
    label: 'Technical Escalation',
    text:
      "Thank you for explaining the issue. I'm forwarding this to our technical support team for further investigation. We'll update you when we have more information.",
  },
  {
    id: 'esc-spec',
    label: 'Specialist Escalation',
    text:
      "Thank you for sharing your concern. This question requires additional expertise, so I recommend discussing it with a qualified healthcare professional. Our support team can still help with the app's tracking and wellness features.",
  },
  {
    id: 'esc-urgent',
    label: 'Urgent Health Concern',
    text:
      'Our support team cannot assess medical emergencies or diagnose symptoms through chat. Please seek immediate medical attention or contact your local emergency service if you may be experiencing an emergency.',
  },
];

export const CLOSING_TEMPLATES = [
  {
    id: 'cls-confirm',
    label: 'Confirm Solution Worked',
    text: 'Did those steps resolve the issue for you? Please let me know if you need any further help.',
  },
  {
    id: 'cls-done',
    label: 'Resolve & Thank You',
    text: 'Your issue has been resolved. Thank you for contacting Bloom Wellness Support — wishing you a calm and balanced day!',
  },
];
