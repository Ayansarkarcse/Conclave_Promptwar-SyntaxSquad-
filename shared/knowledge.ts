import type { EventType, Phase } from './types.ts';

export interface SegmentTpl {
  title: string;
  mins: number;
  owner: string;
  kind?: 'core' | 'meal' | 'ceremony' | 'ops';
  optional?: boolean;
  /** Fixed clock anchor (minutes after event start) the naive draft hard-codes. */
  anchor?: number;
}

export interface BudgetTpl {
  category: string;
  pct: number;
  rationale: string;
  flexible?: boolean;
  catering?: boolean;
}

export interface TaskTpl {
  title: string;
  phase: Phase;
  owner: string;
  priority: 'high' | 'medium' | 'low';
}

export interface Essential {
  key: string;
  pattern: RegExp;
  task: TaskTpl;
}

export interface EventProfile {
  label: string;
  defaultDuration: number;
  defaultStart: string;
  /** Minimum sane catering spend per guest in INR. */
  cateringMinINR: number;
  segments: SegmentTpl[];
  budget: BudgetTpl[];
  tasks: TaskTpl[];
  essentials: Essential[];
  risks: { risk: string; likelihood: 'low' | 'medium' | 'high'; impact: 'low' | 'medium' | 'high'; mitigation: string }[];
}

const commonEssentials: Essential[] = [
  {
    key: 'first-aid',
    pattern: /first[- ]?aid|medical|ambulance/i,
    task: { title: 'Arrange first-aid kit and on-call medical contact', phase: 'T-7', owner: 'Safety Lead', priority: 'high' }
  },
  {
    key: 'av-check',
    pattern: /sound check|av check|tech rehearsal|mic check/i,
    task: { title: 'Run full AV & sound check at the venue', phase: 'T-1', owner: 'Tech Lead', priority: 'high' }
  }
];

export const PROFILES: Record<EventType, EventProfile> = {
  'college-fest': {
    label: 'College Fest',
    defaultDuration: 10,
    defaultStart: '09:00',
    cateringMinINR: 250,
    segments: [
      { title: 'Registration & wristbands', mins: 60, owner: 'Registrations Desk', kind: 'ops' },
      { title: 'Inauguration ceremony', mins: 45, owner: 'Core Committee', kind: 'ceremony' },
      { title: 'Flagship tech competitions', mins: 150, owner: 'Events Team' },
      { title: 'Lunch break', mins: 60, owner: 'Hospitality', kind: 'meal', anchor: 240 },
      { title: 'Workshops & startup expo', mins: 120, owner: 'Events Team' },
      { title: 'Cultural performances', mins: 120, owner: 'Cultural Team' },
      { title: 'Prize distribution', mins: 45, owner: 'Core Committee', kind: 'ceremony' },
      { title: 'Pro-night / DJ headliner', mins: 120, owner: 'Cultural Team', optional: true },
      { title: 'Wrap-up & teardown', mins: 30, owner: 'Logistics', kind: 'ops' }
    ],
    budget: [
      { category: 'Venue & infrastructure', pct: 14, rationale: 'Stage, stalls, power backup, seating' },
      { category: 'Catering', pct: 16, rationale: 'Lunch + refreshments for attendees', catering: true },
      { category: 'Sound, light & AV', pct: 18, rationale: 'Main stage PA, LED wall, lighting rig' },
      { category: 'Artists & entertainment', pct: 20, rationale: 'Headliner + cultural acts', flexible: true },
      { category: 'Prizes & certificates', pct: 12, rationale: 'Competition prize pool & trophies' },
      { category: 'Marketing & merch', pct: 10, rationale: 'Socials, posters, fest tees', flexible: true },
      { category: 'Decor & branding', pct: 6, rationale: 'Entrance arch, backdrops, signage', flexible: true },
      { category: 'Security & logistics', pct: 4, rationale: 'Bouncers, transport, walkie-talkies' }
    ],
    tasks: [
      { title: 'Lock fest dates with college administration', phase: 'T-30', owner: 'Core Committee', priority: 'high' },
      { title: 'Finalise event list & rulebooks', phase: 'T-30', owner: 'Events Team', priority: 'high' },
      { title: 'Pitch & close title sponsors', phase: 'T-30', owner: 'Sponsorship Team', priority: 'high' },
      { title: 'Book headliner artist & sign contract', phase: 'T-14', owner: 'Cultural Team', priority: 'high' },
      { title: 'Open online registrations', phase: 'T-14', owner: 'Registrations Desk', priority: 'medium' },
      { title: 'Confirm sound, light & stage vendor', phase: 'T-14', owner: 'Tech Lead', priority: 'high' },
      { title: 'Print posters, passes & standees', phase: 'T-7', owner: 'Marketing', priority: 'medium' },
      { title: 'Brief volunteers & assign duty roster', phase: 'T-7', owner: 'Volunteer Lead', priority: 'medium' },
      { title: 'Confirm catering headcount & menu', phase: 'T-7', owner: 'Hospitality', priority: 'medium' },
      { title: 'Stage setup & decor install', phase: 'T-1', owner: 'Logistics', priority: 'high' },
      { title: 'Collect prizes & certificates', phase: 'T-1', owner: 'Core Committee', priority: 'medium' },
      { title: 'Open registration desk & wristband check', phase: 'Day-of', owner: 'Registrations Desk', priority: 'high' },
      { title: 'Post-event photo dump & thank-you posts', phase: 'Day-of', owner: 'Marketing', priority: 'low' }
    ],
    essentials: [
      {
        key: 'permission',
        pattern: /permission|noc|police|approval/i,
        task: { title: 'Obtain police NOC & college admin permission letters', phase: 'T-30', owner: 'Core Committee', priority: 'high' }
      },
      {
        key: 'crowd',
        pattern: /crowd|security brief|bouncer/i,
        task: { title: 'Crowd-control plan & security briefing', phase: 'T-1', owner: 'Safety Lead', priority: 'high' }
      },
      ...commonEssentials
    ],
    risks: [
      { risk: 'Headliner delays or cancels', likelihood: 'medium', impact: 'high', mitigation: 'Keep a backup DJ on standby with a signed stand-by fee' },
      { risk: 'Registration queue bottleneck', likelihood: 'high', impact: 'medium', mitigation: 'QR passes + 3 parallel check-in lanes' }
    ]
  },
  workshop: {
    label: 'Workshop',
    defaultDuration: 6,
    defaultStart: '10:00',
    cateringMinINR: 300,
    segments: [
      { title: 'Check-in & welcome kit', mins: 30, owner: 'Ops Desk', kind: 'ops' },
      { title: 'Opening keynote', mins: 45, owner: 'Host', kind: 'ceremony' },
      { title: 'Hands-on session 1', mins: 105, owner: 'Lead Instructor' },
      { title: 'Lunch & networking', mins: 45, owner: 'Hospitality', kind: 'meal', anchor: 165 },
      { title: 'Hands-on session 2', mins: 105, owner: 'Lead Instructor' },
      { title: 'Expert panel & Q&A', mins: 45, owner: 'Host' },
      { title: 'Feedback & certificates', mins: 25, owner: 'Ops Desk', kind: 'ops' }
    ],
    budget: [
      { category: 'Venue & seating', pct: 25, rationale: 'Hall with projector-ready seating' },
      { category: 'Catering', pct: 18, rationale: 'Tea breaks + lunch', catering: true },
      { category: 'Speaker honorarium', pct: 22, rationale: 'Instructor + panelists' },
      { category: 'Tech & AV', pct: 12, rationale: 'Projector, mics, Wi-Fi boost' },
      { category: 'Workshop kits & printing', pct: 13, rationale: 'Handouts, kits, certificates', flexible: true },
      { category: 'Marketing', pct: 10, rationale: 'Promotion & registration platform', flexible: true }
    ],
    tasks: [
      { title: 'Confirm instructor & agenda', phase: 'T-30', owner: 'Organiser', priority: 'high' },
      { title: 'Book venue with projector & Wi-Fi', phase: 'T-30', owner: 'Organiser', priority: 'high' },
      { title: 'Launch registration page', phase: 'T-14', owner: 'Marketing', priority: 'medium' },
      { title: 'Share pre-reading & setup instructions', phase: 'T-7', owner: 'Lead Instructor', priority: 'medium' },
      { title: 'Prepare workshop kits & name tags', phase: 'T-7', owner: 'Ops Desk', priority: 'medium' },
      { title: 'Confirm lunch headcount', phase: 'T-1', owner: 'Hospitality', priority: 'medium' },
      { title: 'Print certificates', phase: 'T-1', owner: 'Ops Desk', priority: 'low' },
      { title: 'Collect feedback form responses', phase: 'Day-of', owner: 'Ops Desk', priority: 'low' }
    ],
    essentials: [
      {
        key: 'wifi',
        pattern: /wi-?fi|internet|bandwidth/i,
        task: { title: 'Stress-test venue Wi-Fi for all attendees', phase: 'T-1', owner: 'Tech Lead', priority: 'high' }
      },
      ...commonEssentials
    ],
    risks: [
      { risk: 'Attendees arrive without required software installed', likelihood: 'high', impact: 'medium', mitigation: 'Pre-workshop setup checklist + 2 floating TAs' },
      { risk: 'No-show rate above 25%', likelihood: 'medium', impact: 'low', mitigation: 'Reminder emails at T-3 and T-1, waitlist' }
    ]
  },
  birthday: {
    label: 'Birthday Party',
    defaultDuration: 4,
    defaultStart: '18:00',
    cateringMinINR: 450,
    segments: [
      { title: 'Guest arrival & welcome drinks', mins: 45, owner: 'Host', kind: 'ops' },
      { title: 'Games & activities', mins: 60, owner: 'Entertainer' },
      { title: 'Cake cutting', mins: 20, owner: 'Host', kind: 'ceremony', anchor: 90 },
      { title: 'Dinner buffet', mins: 75, owner: 'Caterer', kind: 'meal' },
      { title: 'Music & dance floor', mins: 60, owner: 'DJ', optional: true },
      { title: 'Return gifts & farewell', mins: 20, owner: 'Host', kind: 'ops' }
    ],
    budget: [
      { category: 'Venue', pct: 20, rationale: 'Party hall / banquet booking' },
      { category: 'Catering', pct: 30, rationale: 'Dinner buffet + mocktails', catering: true },
      { category: 'Cake & desserts', pct: 8, rationale: 'Theme cake + dessert table' },
      { category: 'Decor & theme', pct: 17, rationale: 'Balloons, backdrop, table styling', flexible: true },
      { category: 'Entertainment', pct: 12, rationale: 'DJ / magician / games host', flexible: true },
      { category: 'Photography', pct: 8, rationale: 'Candid photographer, 3 hrs', flexible: true },
      { category: 'Invites & misc', pct: 5, rationale: 'E-invites, misc supplies', flexible: true }
    ],
    tasks: [
      { title: 'Finalise guest list', phase: 'T-30', owner: 'Host', priority: 'high' },
      { title: 'Book venue', phase: 'T-30', owner: 'Host', priority: 'high' },
      { title: 'Send invitations & track RSVPs', phase: 'T-14', owner: 'Host', priority: 'high' },
      { title: 'Book decorator & lock the theme', phase: 'T-14', owner: 'Decorator', priority: 'medium' },
      { title: 'Book DJ / entertainer', phase: 'T-14', owner: 'Host', priority: 'medium' },
      { title: 'Confirm menu & headcount with caterer', phase: 'T-7', owner: 'Caterer', priority: 'high' },
      { title: 'Create party playlist', phase: 'T-7', owner: 'DJ', priority: 'low' },
      { title: 'Confirm photographer timings', phase: 'T-1', owner: 'Host', priority: 'low' },
      { title: 'Venue decor setup', phase: 'Day-of', owner: 'Decorator', priority: 'high' }
    ],
    essentials: [
      {
        key: 'cake',
        pattern: /cake/i,
        task: { title: 'Order theme cake (+ eggless option) & confirm delivery slot', phase: 'T-7', owner: 'Host', priority: 'high' }
      },
      {
        key: 'return-gifts',
        pattern: /return gift|favou?r/i,
        task: { title: 'Buy & pack return gifts', phase: 'T-1', owner: 'Host', priority: 'medium' }
      },
      {
        key: 'dietary',
        pattern: /allerg|dietary|veg/i,
        task: { title: 'Collect dietary restrictions & allergies', phase: 'T-7', owner: 'Caterer', priority: 'medium' }
      }
    ],
    risks: [
      { risk: 'Cake delivery runs late', likelihood: 'medium', impact: 'high', mitigation: 'Delivery slot 2 hrs before cake cutting, backup bakery saved' },
      { risk: 'Guests arrive late & compress games', likelihood: 'high', impact: 'low', mitigation: 'Games are modular — drop one round if needed' }
    ]
  },
  wedding: {
    label: 'Wedding',
    defaultDuration: 8,
    defaultStart: '16:00',
    cateringMinINR: 900,
    segments: [
      { title: 'Guest arrival & welcome', mins: 45, owner: 'Hospitality', kind: 'ops' },
      { title: 'Wedding ceremony', mins: 90, owner: 'Officiant', kind: 'ceremony' },
      { title: 'Family photographs', mins: 45, owner: 'Photographer' },
      { title: 'Cocktail hour', mins: 60, owner: 'Caterer', kind: 'meal' },
      { title: 'Grand reception entry', mins: 30, owner: 'Emcee', kind: 'ceremony', anchor: 270 },
      { title: 'Dinner service', mins: 90, owner: 'Caterer', kind: 'meal' },
      { title: 'Toasts & speeches', mins: 30, owner: 'Emcee' },
      { title: 'Dance floor opens', mins: 90, owner: 'DJ', optional: true },
      { title: 'Send-off', mins: 20, owner: 'Planner', kind: 'ops' }
    ],
    budget: [
      { category: 'Venue', pct: 22, rationale: 'Banquet / lawn booking' },
      { category: 'Catering', pct: 30, rationale: 'Multi-cuisine dinner + cocktail', catering: true },
      { category: 'Decor & florals', pct: 15, rationale: 'Mandap/stage, florals, lighting', flexible: true },
      { category: 'Photo & video', pct: 10, rationale: 'Candid + cinematic team', flexible: true },
      { category: 'Attire & styling', pct: 10, rationale: 'Outfits, makeup artist', flexible: true },
      { category: 'Music & entertainment', pct: 8, rationale: 'DJ, band, emcee', flexible: true },
      { category: 'Invitations & favours', pct: 5, rationale: 'Cards, favours', flexible: true }
    ],
    tasks: [
      { title: 'Book venue & caterer', phase: 'T-30', owner: 'Planner', priority: 'high' },
      { title: 'Finalise guest list & send invites', phase: 'T-30', owner: 'Family', priority: 'high' },
      { title: 'Book photographer & videographer', phase: 'T-30', owner: 'Planner', priority: 'high' },
      { title: 'Decor design sign-off', phase: 'T-14', owner: 'Decorator', priority: 'medium' },
      { title: 'Trial makeup & final outfit fitting', phase: 'T-14', owner: 'Couple', priority: 'medium' },
      { title: 'Seating plan & guest RSVP closure', phase: 'T-7', owner: 'Planner', priority: 'high' },
      { title: 'Confirm vendor arrival timings', phase: 'T-1', owner: 'Planner', priority: 'high' },
      { title: 'Emergency kit (pins, meds, chargers)', phase: 'Day-of', owner: 'Planner', priority: 'medium' }
    ],
    essentials: [
      {
        key: 'rehearsal',
        pattern: /rehearsal/i,
        task: { title: 'Ceremony rehearsal with family & officiant', phase: 'T-1', owner: 'Planner', priority: 'high' }
      },
      ...commonEssentials
    ],
    risks: [
      { risk: 'Ceremony overruns into dinner', likelihood: 'high', impact: 'medium', mitigation: 'Hard-stop cues to the emcee, buffer before dinner' },
      { risk: 'Weather disrupts outdoor setup', likelihood: 'medium', impact: 'high', mitigation: 'Covered backup area reserved' }
    ]
  },
  corporate: {
    label: 'Corporate Offsite',
    defaultDuration: 8,
    defaultStart: '09:00',
    cateringMinINR: 1200,
    segments: [
      { title: 'Arrival & breakfast', mins: 45, owner: 'Ops', kind: 'meal' },
      { title: 'Leadership address', mins: 30, owner: 'CEO Office', kind: 'ceremony' },
      { title: 'Strategy workshop', mins: 120, owner: 'Facilitator' },
      { title: 'Lunch', mins: 60, owner: 'Hospitality', kind: 'meal', anchor: 210 },
      { title: 'Team-building challenge', mins: 120, owner: 'Facilitator' },
      { title: 'Awards & recognition', mins: 45, owner: 'HR', kind: 'ceremony' },
      { title: 'Dinner & networking', mins: 90, owner: 'Hospitality', kind: 'meal', optional: true }
    ],
    budget: [
      { category: 'Venue & stay', pct: 30, rationale: 'Resort conference hall + rooms' },
      { category: 'Catering', pct: 22, rationale: 'Breakfast, lunch, dinner, breaks', catering: true },
      { category: 'Travel', pct: 15, rationale: 'Bus charter / cab pooling' },
      { category: 'Facilitation & activities', pct: 13, rationale: 'Workshop facilitator + team games', flexible: true },
      { category: 'AV & production', pct: 10, rationale: 'Projectors, mics, livestream', flexible: true },
      { category: 'Swag & awards', pct: 10, rationale: 'Branded kits & trophies', flexible: true }
    ],
    tasks: [
      { title: 'Align objectives with leadership', phase: 'T-30', owner: 'HR', priority: 'high' },
      { title: 'Shortlist & book resort', phase: 'T-30', owner: 'Admin', priority: 'high' },
      { title: 'Book travel & share itinerary', phase: 'T-14', owner: 'Admin', priority: 'high' },
      { title: 'Design workshop content', phase: 'T-14', owner: 'Facilitator', priority: 'medium' },
      { title: 'Order swag kits', phase: 'T-14', owner: 'HR', priority: 'low' },
      { title: 'Finalise awards list', phase: 'T-7', owner: 'HR', priority: 'medium' },
      { title: 'Collect dietary preferences', phase: 'T-7', owner: 'Hospitality', priority: 'medium' },
      { title: 'Share day-of contact sheet', phase: 'T-1', owner: 'Ops', priority: 'medium' }
    ],
    essentials: [
      {
        key: 'insurance',
        pattern: /insurance|emergency contact/i,
        task: { title: 'Collect emergency contacts & verify travel insurance', phase: 'T-7', owner: 'HR', priority: 'high' }
      },
      ...commonEssentials
    ],
    risks: [
      { risk: 'Travel delays shrink the agenda', likelihood: 'medium', impact: 'medium', mitigation: 'Depart 60 min earlier; agenda has a flex block' },
      { risk: 'Low engagement in workshop', likelihood: 'medium', impact: 'medium', mitigation: 'Pre-survey and small-group format' }
    ]
  },
  hackathon: {
    label: 'Hackathon',
    defaultDuration: 12,
    defaultStart: '09:00',
    cateringMinINR: 400,
    segments: [
      { title: 'Check-in & team formation', mins: 45, owner: 'Ops Desk', kind: 'ops' },
      { title: 'Opening & problem reveal', mins: 30, owner: 'Organisers', kind: 'ceremony' },
      { title: 'Hacking sprint 1', mins: 180, owner: 'Participants' },
      { title: 'Lunch', mins: 45, owner: 'Hospitality', kind: 'meal', anchor: 240 },
      { title: 'Mentor rounds', mins: 120, owner: 'Mentors' },
      { title: 'Hacking sprint 2', mins: 180, owner: 'Participants' },
      { title: 'Submissions close', mins: 30, owner: 'Ops Desk', kind: 'ops' },
      { title: 'Demos & judging', mins: 90, owner: 'Judges' },
      { title: 'Awards & closing', mins: 30, owner: 'Organisers', kind: 'ceremony' }
    ],
    budget: [
      { category: 'Venue & power', pct: 16, rationale: 'Hall, extension boards, power backup' },
      { category: 'Catering', pct: 20, rationale: 'Breakfast, lunch, snacks, coffee', catering: true },
      { category: 'Prize pool', pct: 30, rationale: 'Top 3 + special tracks' },
      { category: 'Internet & cloud credits', pct: 10, rationale: 'Dedicated lease line' },
      { category: 'Swag & merch', pct: 12, rationale: 'Tees, stickers, badges', flexible: true },
      { category: 'Marketing', pct: 7, rationale: 'Outreach & community partners', flexible: true },
      { category: 'Judges & mentors', pct: 5, rationale: 'Travel & hospitality', flexible: true }
    ],
    tasks: [
      { title: 'Finalise themes & problem statements', phase: 'T-30', owner: 'Organisers', priority: 'high' },
      { title: 'Onboard sponsors & prize pool', phase: 'T-30', owner: 'Sponsorship', priority: 'high' },
      { title: 'Open registrations on Devfolio/Unstop', phase: 'T-30', owner: 'Marketing', priority: 'high' },
      { title: 'Confirm judges & mentors', phase: 'T-14', owner: 'Organisers', priority: 'high' },
      { title: 'Publish judging rubric', phase: 'T-7', owner: 'Organisers', priority: 'medium' },
      { title: 'Order swag & badges', phase: 'T-7', owner: 'Ops Desk', priority: 'low' },
      { title: 'Shortlist & notify teams', phase: 'T-7', owner: 'Organisers', priority: 'high' },
      { title: 'Set up submission portal', phase: 'T-1', owner: 'Tech Lead', priority: 'high' }
    ],
    essentials: [
      {
        key: 'internet',
        pattern: /internet|wi-?fi|bandwidth|lease/i,
        task: { title: 'Load-test Wi-Fi for full headcount + backup 5G dongles', phase: 'T-1', owner: 'Tech Lead', priority: 'high' }
      },
      {
        key: 'power',
        pattern: /power|extension|generator/i,
        task: { title: 'Place power strips at every table & confirm generator', phase: 'T-1', owner: 'Ops Desk', priority: 'high' }
      },
      ...commonEssentials
    ],
    risks: [
      { risk: 'Network collapses under load', likelihood: 'medium', impact: 'high', mitigation: 'Dual ISP + hotspot pool' },
      { risk: 'Judging overruns', likelihood: 'high', impact: 'medium', mitigation: 'Parallel judging panels, 4-min demo cap' }
    ]
  },
  custom: {
    label: 'Custom Event',
    defaultDuration: 5,
    defaultStart: '11:00',
    cateringMinINR: 400,
    segments: [
      { title: 'Arrivals & welcome', mins: 30, owner: 'Host', kind: 'ops' },
      { title: 'Opening segment', mins: 45, owner: 'Host', kind: 'ceremony' },
      { title: 'Main programme', mins: 120, owner: 'Program Lead' },
      { title: 'Meal service', mins: 60, owner: 'Caterer', kind: 'meal', anchor: 120 },
      { title: 'Engagement activity', mins: 60, owner: 'Program Lead', optional: true },
      { title: 'Closing & thank-yous', mins: 20, owner: 'Host', kind: 'ceremony' }
    ],
    budget: [
      { category: 'Venue', pct: 25, rationale: 'Primary space booking' },
      { category: 'Catering', pct: 25, rationale: 'Meal + refreshments', catering: true },
      { category: 'Production & AV', pct: 15, rationale: 'Sound, screens, lighting' },
      { category: 'Program & talent', pct: 15, rationale: 'Speakers / performers', flexible: true },
      { category: 'Decor', pct: 12, rationale: 'Styling & signage', flexible: true },
      { category: 'Marketing & invites', pct: 8, rationale: 'Promotion & invites', flexible: true }
    ],
    tasks: [
      { title: 'Define goals & success metrics', phase: 'T-30', owner: 'Organiser', priority: 'high' },
      { title: 'Book venue', phase: 'T-30', owner: 'Organiser', priority: 'high' },
      { title: 'Send invites & collect RSVPs', phase: 'T-14', owner: 'Organiser', priority: 'high' },
      { title: 'Lock vendors (catering, AV, decor)', phase: 'T-14', owner: 'Organiser', priority: 'high' },
      { title: 'Confirm run-of-show with all owners', phase: 'T-7', owner: 'Program Lead', priority: 'medium' },
      { title: 'Final headcount to caterer', phase: 'T-1', owner: 'Organiser', priority: 'medium' }
    ],
    essentials: [...commonEssentials],
    risks: [{ risk: 'Vendor no-show', likelihood: 'low', impact: 'high', mitigation: 'Keep two backup vendor contacts per category' }]
  }
};

export const OUTDOOR_ESSENTIAL: Essential = {
  key: 'weather',
  pattern: /weather|rain|tent|canopy/i,
  task: { title: 'Book rain-backup tent / canopy & check weather forecast', phase: 'T-7', owner: 'Logistics', priority: 'high' }
};

export const LARGE_EVENT_ESSENTIAL: Essential = {
  key: 'fire-safety',
  pattern: /fire|evacuation|emergency exit/i,
  task: { title: 'Fire-safety audit & mark evacuation routes', phase: 'T-7', owner: 'Safety Lead', priority: 'high' }
};

export const essentialsFor = (type: EventType, venue: string, guests: number): Essential[] => {
  const list = [...PROFILES[type].essentials];
  if (venue !== 'indoor') list.push(OUTDOOR_ESSENTIAL);
  if (guests >= 200) list.push(LARGE_EVENT_ESSENTIAL);
  return list;
};

export const cateringMin = (type: EventType, currency: 'INR' | 'USD' | 'EUR'): number => {
  const ppp = currency === 'INR' ? 1 : currency === 'USD' ? 1 / 30 : 1 / 33;
  return Math.round(PROFILES[type].cateringMinINR * ppp);
};
