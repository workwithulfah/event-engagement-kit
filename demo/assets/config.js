/* =====================================================================
   EVENT ENGAGEMENT KIT · settings
   ---------------------------------------------------------------------
   This is the ONLY file you need to edit to rebrand the kit.
   1. API_URL  : paste your Google Apps Script Web App URL (ends in /exec).
                 Leave it empty ('') to run in DEMO MODE (fake data,
                 saved only in the visitor's browser).
   2. EVENT    : name, date, venue, tagline, organizer.
   3. THEME    : colours. Any CSS colour works (#hex, rgb()).
   4. LANDING  : texts, agenda, speakers, FAQ for the landing page.
   5. BINGO    : the 9 Human Bingo squares.
   ===================================================================== */
window.KIT = {
  API_URL: '',

  EVENT: {
    name: 'Nexus Summit 2026',
    short: 'NEXUS 2026',
    tagline: 'Connect · Learn · Grow Global',
    date: 'Saturday, 19 December 2026',
    time: '08:00 – 17:00 WIB',
    venue: 'Nexus Hall, Jakarta',
    mapsUrl: 'https://maps.google.com/?q=Jakarta',
    organizer: 'Nexus Community',
    contactEmail: 'hello@nexus-summit.example',
    instagram: 'https://instagram.com/',
    pointsName: 'Nexus Points',          // what you call your points
    groupLabel: 'Table'                  // "Table", "Team", "Squad", ...
  },

  THEME: {
    ink: '#070b1f',      // page background
    deep: '#0d1433',     // dark surface / text on buttons
    primary: '#22d3ee',  // main accent (cyan)
    secondary: '#7c5cff',// second accent (violet)
    highlight: '#5eead4',// light accent (mint)
    text: '#eef2ff'      // main text colour
  },

  LANDING: {
    eyebrow: 'The yearly gathering for remote professionals',
    heroTitle: 'One day.<br>Hundreds of<br>connections.',
    heroText: 'Talks, hands-on clinics and games that make it easy to meet people. Register in a minute, collect points before and during the event, and leave with a network that lasts.',
    stats: [
      { value: '150+', label: 'Participants' },
      { value: '6', label: 'Speakers' },
      { value: '12', label: 'Table groups' },
      { value: '1', label: 'Unforgettable day' }
    ],
    about: 'Nexus Summit brings together freelancers, virtual assistants and remote workers for a full day of practical learning. Every activity is connected: you register online, get a QR ticket, earn points from challenges, draw yourself on the Face Wall, ask speakers questions from your phone and play Human Bingo to meet new people.',
    agenda: [
      { time: '08:00', title: 'Check-in & Welcome Coffee', desc: 'Scan your QR ticket at the door. Early birds get bonus points.' },
      { time: '09:00', title: 'Opening Keynote', desc: 'Building a career that works from anywhere.' },
      { time: '10:00', title: 'Human Bingo Ice-Breaker', desc: 'Find people, take selfies, fill your card.' },
      { time: '10:45', title: 'Panel: Landing International Clients', desc: 'Pitch, portfolio and profile that get replies.' },
      { time: '12:00', title: 'Lunch & Networking', desc: 'Meet your table group.' },
      { time: '13:00', title: 'Hands-on Clinics', desc: 'Small-group sessions with each speaker.' },
      { time: '15:00', title: 'Group Pitch Battle', desc: 'Every table pitches. The room votes.' },
      { time: '16:15', title: 'Awards & Closing', desc: 'Top point collectors win mentoring seats.' }
    ],
    speakers: [
      { name: 'Amara Lestari', role: 'Founder, Remote Studio', topic: 'Opening Keynote' },
      { name: 'Daniel Okafor', role: 'Head of Talent, Bridgework', topic: 'What clients look for' },
      { name: 'Sofia Reyes', role: 'Senior Executive Assistant', topic: 'Systems that save hours' },
      { name: 'Rizky Pratama', role: 'Automation Consultant', topic: 'AI tools in daily work' },
      { name: 'Mei Tanaka', role: 'Brand Strategist', topic: 'Personal branding' },
      { name: 'Hana Wijaya', role: 'Community Lead, Nexus', topic: 'Host & moderator' }
    ],
    prizes: 'The top 6 point collectors win a 1-on-1 mentoring session. The best table group wins the Pitch Battle trophy.',
    faq: [
      { q: 'Is the event free?', a: 'Yes. Seats are limited, so register early.' },
      { q: 'How do I get my ticket?', a: 'Right after you register you get a QR ticket. Save it or take a screenshot. You can also find it again with your email.' },
      { q: 'How do I collect points?', a: 'Open the Participant Hub with your ticket ID and email. Complete challenges before the event, check in on time, ask questions and join the games.' },
      { q: 'Do I need to install an app?', a: 'No. Everything runs in your phone browser.' }
    ]
  },

  BINGO: {
    CARD_ID: 'nexus-2026',   // change this to give everyone an empty card again
    PROMPTS: [
      { short: 'Works with a client abroad',  text: 'Find someone who works with a client in another country', type: 'person' },
      { short: 'Uses AI tools every day',     text: 'Find someone who uses AI tools every day',                 type: 'person' },
      { short: 'Came from another city',      text: 'Find someone who travelled from another city today',       type: 'person' },
      { short: 'Has a pet',                   text: 'Find someone who has a pet at home',                       type: 'person' },
      { short: 'Your table group',            text: 'Take a photo with your table group',                       type: 'group'  },
      { short: 'Speaks 3 languages',          text: 'Find someone who speaks three languages',                  type: 'person' },
      { short: 'Event committee',             text: 'Find someone from the event committee',                    type: 'person' },
      { short: 'Never met before today',      text: 'Find someone you have never met before today',             type: 'person' },
      { short: 'Same birthday month',         text: 'Find someone born in the same month as you',               type: 'person' }
    ]
  }
};
