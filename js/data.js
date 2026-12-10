// =========================================================
// data.js - Loads local JSON files and manages localStorage
// =========================================================

const STORAGE_KEY = "humber_career_connect_prototype_v1";

// Fallback copy of the local JSON data in case index.html
// is opened directly via file:// where browser fetch() is blocked.
const FALLBACK_JOBS = [
  {
    id: "job-1",
    title: "Junior Front-End Web Developer",
    company: "NorthStar Digital Studio",
    program: "Multimedia Design & Development",
    type: "Internship",
    location: "Toronto, ON (Hybrid)",
    pay: "$22/hr",
    deadline: "2026-12-20",
    skills: ["HTML", "CSS", "JavaScript"],
    description: "Assist our web team with building responsive landing pages and interactive prototypes for client campaigns.",
    expectations: "Currently enrolled in Multimedia Design & Development or related program. Basic Git knowledge is an asset.",
    contactEmail: "careers@northstardigital.example.com",
    postedBy: "Employer"
  },
  {
    id: "job-2",
    title: "UI/UX Design Intern",
    company: "MapleLeaf Apps",
    program: "Multimedia Design & Development",
    type: "Internship",
    location: "Remote",
    pay: "$21/hr",
    deadline: "2026-12-22",
    skills: ["Figma", "UI/UX Design", "Wireframing"],
    description: "Create mid-fidelity wireframes, mobile user flows, and clickable prototypes for our student productivity app.",
    expectations: "Portfolio with at least 2 UI/UX case studies. Comfortable presenting design decisions in weekly standups.",
    contactEmail: "design@mapleleafapps.example.com",
    postedBy: "Employer"
  },
  {
    id: "job-3",
    title: "Interactive Media Assistant",
    company: "Humber Lakeshore Media Lab",
    program: "Multimedia Design & Development",
    type: "Part-Time",
    location: "On-Campus (Lakeshore)",
    pay: "$19/hr",
    deadline: "2026-12-18",
    skills: ["HTML", "CSS", "Figma"],
    description: "Support faculty and students with digital showcase pages, accessibility checks, and interactive exhibition screens.",
    expectations: "10-15 hours per week between classes. Strong communication and attention to detail.",
    contactEmail: "medialab@humber.example.ca",
    postedBy: "Employer"
  },
  {
    id: "job-4",
    title: "Junior Software Developer (Co-op)",
    company: "FinTech Toronto",
    program: "Computer Programming",
    type: "Co-op",
    location: "Toronto, ON (On-Site)",
    pay: "$25/hr",
    deadline: "2027-01-05",
    skills: ["JavaScript", "Python", "SQL"],
    description: "Work with senior engineers to build internal dashboards, write unit tests, and maintain API integrations.",
    expectations: "Strong problem-solving skills and completion of introductory database and web programming courses.",
    contactEmail: "coop@fintechto.example.com",
    postedBy: "Employer"
  },
  {
    id: "job-5",
    title: "QA & Test Automation Student",
    company: "CloudGrid Systems",
    program: "Computer Programming",
    type: "Part-Time",
    location: "Remote",
    pay: "$23/hr",
    deadline: "2026-12-28",
    skills: ["JavaScript", "Testing", "Git"],
    description: "Write test scripts, log bug reports, and verify mobile and desktop web builds before weekly releases.",
    expectations: "Detail-oriented mindset and familiarity with browser developer tools.",
    contactEmail: "qa-hiring@cloudgrid.example.com",
    postedBy: "Employer"
  },
  {
    id: "job-6",
    title: "IT Helpdesk & Web Support",
    company: "Campus Tech Services",
    program: "Computer Programming",
    type: "Part-Time",
    location: "On-Campus (North)",
    pay: "$18.50/hr",
    deadline: "2026-12-15",
    skills: ["Troubleshooting", "Networking", "HTML"],
    description: "Assist students with software setup, basic web portal issues, and classroom AV equipment.",
    expectations: "Friendly customer service attitude and reliable weekday availability.",
    contactEmail: "itjobs@humber.example.ca",
    postedBy: "Employer"
  },
  {
    id: "job-7",
    title: "Junior Graphic Designer",
    company: "Print & Pixel Co.",
    program: "Graphic Design",
    type: "Part-Time",
    location: "Etobicoke, ON (Hybrid)",
    pay: "$20/hr",
    deadline: "2026-12-24",
    skills: ["Illustrator", "Photoshop", "Typography"],
    description: "Design social media graphics, event posters, and clean brand guidelines for small local businesses.",
    expectations: "Strong typography fundamentals and ability to prepare print-ready PDF files.",
    contactEmail: "studio@printpixel.example.com",
    postedBy: "Employer"
  },
  {
    id: "job-8",
    title: "Brand & Visual Layout Assistant",
    company: "Harbourfront Collective",
    program: "Graphic Design",
    type: "Freelance",
    location: "Remote",
    pay: "$600 flat",
    deadline: "2026-12-19",
    skills: ["Figma", "Photoshop", "Layout"],
    description: "Create a 12-page digital lookbook and social launch kit for an upcoming winter art showcase.",
    expectations: "Must deliver editable source files and web-optimized exports within 3 weeks.",
    contactEmail: "hello@harbourfront.example.com",
    postedBy: "Employer"
  },
  {
    id: "job-9",
    title: "Packaging & Print Production Intern",
    company: "GreenBox Packaging",
    program: "Graphic Design",
    type: "Internship",
    location: "Mississauga, ON",
    pay: "$21/hr",
    deadline: "2027-01-10",
    skills: ["Illustrator", "InDesign", "Print Prep"],
    description: "Prepare dielines, check colour separations, and build 3D mockups for eco-friendly retail packaging.",
    expectations: "Enrolled in Graphic Design program; experience with Adobe Creative Cloud required.",
    contactEmail: "hr@greenbox.example.com",
    postedBy: "Employer"
  },
  {
    id: "job-10",
    title: "Digital Marketing Coordinator (Junior)",
    company: "WestEnd Retail Group",
    program: "Business & Marketing",
    type: "Part-Time",
    location: "Toronto, ON (Hybrid)",
    pay: "$20/hr",
    deadline: "2026-12-21",
    skills: ["Social Media", "Copywriting", "Analytics"],
    description: "Schedule weekly social campaigns, draft newsletter copy, and track engagement metrics.",
    expectations: "Strong writing skills and familiarity with Instagram, LinkedIn, and basic spreadsheet reporting.",
    contactEmail: "marketing@westend.example.com",
    postedBy: "Employer"
  },
  {
    id: "job-11",
    title: "E-Commerce Content Specialist",
    company: "UrbanGoods Canada",
    program: "Business & Marketing",
    type: "Part-Time",
    location: "Remote",
    pay: "$19.50/hr",
    deadline: "2026-12-30",
    skills: ["HTML", "Copywriting", "SEO"],
    description: "Update product descriptions, format store promotional banners, and optimize category pages for search.",
    expectations: "Basic HTML formatting knowledge and keen eye for clean product presentation.",
    contactEmail: "jobs@urbangoods.example.com",
    postedBy: "Employer"
  },
  {
    id: "job-12",
    title: "Business Operations Analyst Intern",
    company: "CivicMetrics Partners",
    program: "Business & Marketing",
    type: "Co-op",
    location: "Toronto, ON (On-Site)",
    pay: "$24/hr",
    deadline: "2027-01-08",
    skills: ["Excel", "Research", "Presentations"],
    description: "Compile weekly client performance reports, summarize market research, and support proposal decks.",
    expectations: "Organized, analytical, and comfortable presenting data clearly to team leads.",
    contactEmail: "talent@civicmetrics.example.com",
    postedBy: "Employer"
  },
  {
    id: "job-13",
    title: "Video Editor & Motion Assistant",
    company: "Lakeview Productions",
    program: "Film & Television",
    type: "Part-Time",
    location: "Etobicoke, ON",
    pay: "$22/hr",
    deadline: "2026-12-23",
    skills: ["Premiere Pro", "After Effects", "Storyboarding"],
    description: "Edit short documentary clips, add clean lower-thirds titles, and sync audio for web distribution.",
    expectations: "Provide links or samples of 2-3 edited video pieces. Comfortable organizing multi-camera footage.",
    contactEmail: "post@lakeviewprod.example.com",
    postedBy: "Employer"
  },
  {
    id: "job-14",
    title: "Production Assistant (Short Film)",
    company: "SilverFrame Studios",
    program: "Film & Television",
    type: "Freelance",
    location: "Toronto, ON",
    pay: "$220/day",
    deadline: "2026-12-17",
    skills: ["On-Set Support", "Scheduling", "Camera Setup"],
    description: "Assist camera and lighting crews during a 4-day independent shoot in downtown Toronto.",
    expectations: "Reliable, punctual, and able to lift standard production gear up to 25 lbs.",
    contactEmail: "crew@silverframe.example.com",
    postedBy: "Employer"
  },
  {
    id: "job-15",
    title: "Mobile Prototype Tester & UX Researcher",
    company: "CivicTransit App Team",
    program: "Multimedia Design & Development",
    type: "Freelance",
    location: "Remote",
    pay: "$23/hr",
    deadline: "2026-12-27",
    skills: ["UI/UX Design", "Figma", "JavaScript"],
    description: "Conduct 5 usability test sessions with commuters and document UI improvements in Figma.",
    expectations: "Experience running structured user interviews and synthesizing actionable findings.",
    contactEmail: "ux@civictransit.example.com",
    postedBy: "Employer"
  }
];

const FALLBACK_STUDENT_DATA = {
  studentProfile: {
    name: "Alex Jordan",
    program: "Multimedia Design & Development",
    skills: ["HTML", "CSS", "JavaScript", "UI/UX Design", "Figma"],
    availableSkills: [
      "HTML",
      "CSS",
      "JavaScript",
      "UI/UX Design",
      "Figma",
      "Python",
      "SQL",
      "Illustrator",
      "Photoshop",
      "Premiere Pro",
      "Copywriting",
      "Testing"
    ]
  },
  grades: [
    { code: "MMDD 201", title: "Interactive Web Development", term: "Fall 2026", percentage: 91, letter: "A+" },
    { code: "MMDD 204", title: "Mobile UX & Prototyping", term: "Fall 2026", percentage: 87, letter: "A" },
    { code: "MMDD 210", title: "Visual Systems & Layout", term: "Fall 2026", percentage: 84, letter: "A-" },
    { code: "MMDD 215", title: "Digital Storytelling & Media", term: "Fall 2026", percentage: 79, letter: "B+" },
    { code: "COMM 200", title: "Professional Portfolio Practice", term: "Fall 2026", percentage: 88, letter: "A" }
  ],
  blackboardAssignments: [
    {
      id: "bb-1",
      title: "Transit Companion Mobile Prototype",
      course: "MMDD 204 - Mobile UX & Prototyping",
      date: "Nov 2026",
      description: "Mid-fidelity iPhone wireframe prototype helping Toronto commuters check real-time bus arrivals and accessible routes.",
      skills: ["Figma", "UI/UX Design"],
      fromBlackboard: true,
      teacherFeedback: "Strong information hierarchy and clear tab navigation. Next step: document your user testing iterations in your portfolio.",
      isGroupProject: false,
      groupDetails: "",
      myContribution: "",
      processNotes: "",
      processAttachments: []
    },
    {
      id: "bb-2",
      title: "Responsive Event Microsite",
      course: "MMDD 201 - Interactive Web Development",
      date: "Oct 2026",
      description: "Built a multi-section campus showcase website using semantic HTML, Flexbox/Grid CSS, and vanilla JavaScript filtering.",
      skills: ["HTML", "CSS", "JavaScript"],
      fromBlackboard: true,
      teacherFeedback: "Clean, readable code and smooth filter interactions. Be sure to highlight which components you coded yourself.",
      isGroupProject: true,
      groupDetails: "Team of 3 students",
      myContribution: "",
      processNotes: "",
      processAttachments: []
    },
    {
      id: "bb-3",
      title: "Minimalist Editorial Grid System",
      course: "MMDD 210 - Visual Systems & Layout",
      date: "Oct 2026",
      description: "Typographic hierarchy and modular grid layout study designed for mobile and tablet reading viewports.",
      skills: ["UI/UX Design", "Figma"],
      fromBlackboard: true,
      teacherFeedback: "Great contrast and spacing rhythm. Attaching your early thumbnail sketches will make this case study stand out to employers.",
      isGroupProject: false,
      groupDetails: "",
      myContribution: "",
      processNotes: "",
      processAttachments: []
    }
  ]
};

// Load local JSON files with automatic fallback for file:// usage
async function loadPrototypeSeedData() {
  let jobs = FALLBACK_JOBS;
  let studentData = FALLBACK_STUDENT_DATA;

  try {
    const [jobsRes, studentRes] = await Promise.all([
      fetch("data/jobs.json"),
      fetch("data/student.json")
    ]);
    if (jobsRes.ok) {
      jobs = await jobsRes.json();
    }
    if (studentRes.ok) {
      studentData = await studentRes.json();
    }
  } catch (err) {
    // Running via file:// without a server uses the embedded JSON copy cleanly
    console.info("Using local fallback JSON data.");
  }

  return {
    jobs: JSON.parse(JSON.stringify(jobs)),
    studentData: JSON.parse(JSON.stringify(studentData))
  };
}

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    return null;
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn("Could not save to localStorage:", err);
  }
}

function clearSavedState() {
  localStorage.removeItem(STORAGE_KEY);
}
