/* =====================================================================
 * data.js  -  SAMPLE DATA for the CampusCare demo
 * =====================================================================
 * There is no database or server in this project, so all the "pre-existing"
 * information lives here as one big JavaScript object called window.CC_DATA.
 *
 * script.js reads it like this:   const DATA = window.CC_DATA;
 *
 * What is inside (top to bottom):
 *   categories -> the 8 complaint categories shown in drop-downs
 *   locations  -> the campus places a student can choose
 *   route      -> AUTO-ROUTING table: category -> team that handles it
 *   admin / student -> the two demo users (names are used for checks and avatars)
 *   now        -> a FIXED "today" for the demo. SLA countdowns are calculated from
 *                 this date, which is why all sample cases are dated May 2024.
 *   teams      -> the 4 service teams (name, e-mail, members ...)
 *   cases      -> the sample complaints (each one is a small object)
 *
 * New complaints that a student submits are NOT added here. They are saved in
 * the browser's localStorage (key: campuscare_complaints) by script.js.
 * ===================================================================== */
window.CC_DATA = {

 // ---- Complaint categories (used in the Submit form and the filters) ----
 "categories": [
  "Facilities",
  "Maintenance",
  "Housekeeping",
  "IT & Network",
  "Hostel",
  "Mess & Food",
  "Academics",
  "Security"
 ],
 // ---- Campus locations offered in the "Location" drop-down ----
 "locations": [
  "Hostel C · Ground Floor",
  "Hostel C · Washroom",
  "Hostel C · Room C-15",
  "Hostel 2",
  "Central Library · Floor 2",
  "Block B",
  "Admin Block",
  "Engineering Block · Room 204",
  "Seminar Hall",
  "Cafeteria",
  "Sports Complex",
  "Parking Lot 3",
  "Gate 2",
  "Other"
 ],
 // ---- AUTO-ROUTING RULES ----
 // When a complaint is submitted, script.js looks up its category here to decide
 // which team receives it.  Example: category "Hostel" -> "Hostel Management".
 "route": {
  "Facilities": "Facilities Office",
  "Maintenance": "Facilities Office",
  "Housekeeping": "Facilities Office",
  "IT & Network": "IT Services",
  "Hostel": "Hostel Management",
  "Mess & Food": "Hostel Management",
  "Academics": "Student Affairs",
  "Security": "Student Affairs"
 },
 // ---- Demo users: the logged-in staff admin and the logged-in student ----
 "admin": "Jordan Lee",
 "student": "Aisha Khan",
 // The fake "current time" of the demo (ISO format: YYYY-MM-DDTHH:MM:SS).
 "now": "2024-05-18T15:30:00",
 // ---- Service teams.  "members" fills the Assignee drop-down; "open" is the open-case count shown on cards ----
 "teams": [
  {
   "name": "Facilities Office",
   "sub": "Maintenance Team",
   "email": "facilities@campus.edu",
   "open": 58,
   "icon": "home",
   "desc": "Handles maintenance, infrastructure and facility-related issues.",
   "members": [
    "Marcus Reed",
    "Priya Menon",
    "Ravi Kulkarni"
   ]
  },
  {
   "name": "IT Services",
   "sub": "Network & Hardware Team",
   "email": "it@campus.edu",
   "open": 34,
   "icon": "monitor",
   "desc": "Handles hardware, software and network-related issues.",
   "members": [
    "Anil Kumar",
    "Nisha Gupta",
    "Jay Desai"
   ]
  },
  {
   "name": "Hostel Management",
   "sub": "Residence Team",
   "email": "hostel@campus.edu",
   "open": 22,
   "icon": "home",
   "desc": "Handles hostel, mess, and residence-related issues.",
   "members": [
    "Suresh Kamath",
    "Anita Pillai",
    "Vikram Mehra"
   ]
  },
  {
   "name": "Student Affairs",
   "sub": "Student Services Team",
   "email": "studentaffairs@campus.edu",
   "open": 14,
   "icon": "people",
   "desc": "Handles student services, conduct and general enquiries.",
   "members": [
    "Rohit Bansal",
    "Sana Mirza",
    "Kavita Thomas"
   ]
  }
 ],
 // ---- Sample complaints ----
 // Meaning of each field of a case:
 //   id        unique Case ID            title/desc   short title and full description
 //   category  one of the categories     location     where it happened
 //   priority  Urgent / High / Medium / Low
 //   status    Open / In progress / Resolved / Closed
 //   by        student who filed it      team/assignee  who is handling it
 //   created   when it was filed         incident     when the problem happened
 //   sla       minutes left to respond (null when finished)
 //   note      short line on the student's list    closed   date it was finished (or null)
 //   related   IDs of similar cases      files        attachments (name + size)
 //   updates   messages shown to the STUDENT        activity   internal log shown to STAFF
 "cases": [
  {
   "id": "CC-2024-0187",
   "title": "Water leaking from ceiling in Hostel C",
   "category": "Maintenance",
   "location": "Hostel C · Ground Floor",
   "priority": "Urgent",
   "status": "In progress",
   "by": "Aisha Khan",
   "team": "Facilities Office",
   "assignee": "Marcus Reed",
   "created": "2024-05-18T09:24",
   "incident": "2024-05-18T08:45",
   "desc": "Water is leaking from the ceiling near Room C-12. The ceiling is damp and water is dripping continuously, causing water to collect on the floor. Please inspect and fix it at the earliest.",
   "sla": 72,
   "note": "Facilities Office is on it — inspection scheduled",
   "closed": null,
   "related": [
    "CC-2024-0150",
    "CC-2024-0101"
   ],
   "files": [
    {
     "name": "leak-ceiling.jpg",
     "size": "142 KB"
    },
    {
     "name": "leak-floor.jpg",
     "size": "118 KB"
    }
   ],
   "updates": [
    {
     "who": "Facilities Office (Administrator)",
     "ts": "2024-05-18T09:31",
     "text": "Thank you for reporting this. Marcus Reed has been assigned and an inspection is scheduled."
    }
   ],
   "activity": [
    {
     "title": "Note added by admin",
     "ts": "2024-05-18T09:31",
     "text": "Acknowledged. Inspection scheduled."
    }
   ]
  },
  {
   "id": "CC-2024-0150",
   "title": "Drainage block near Hostel C washroom",
   "category": "Maintenance",
   "location": "Hostel C · Washroom",
   "priority": "Medium",
   "status": "In progress",
   "by": "Aisha Khan",
   "team": "Facilities Office",
   "assignee": "Marcus Reed",
   "created": "2024-05-18T08:50",
   "incident": "2024-05-18T08:50",
   "desc": "The drain near the Hostel C washroom is blocked and water is backing up into the corridor.",
   "sla": 390,
   "note": "Facilities Office is clearing the drain",
   "closed": null,
   "related": [
    "CC-2024-0187",
    "CC-2024-0101"
   ],
   "files": [],
   "updates": [
    {
     "who": "Facilities Office (Administrator)",
     "ts": "2024-05-18T09:10",
     "text": "We have assigned Marcus Reed to clear the drain."
    }
   ],
   "activity": []
  },
  {
   "id": "CC-2024-0142",
   "title": "Library AC not working",
   "category": "Facilities",
   "location": "Central Library · Floor 2",
   "priority": "Medium",
   "status": "In progress",
   "by": "Aisha Khan",
   "team": "Facilities Office",
   "assignee": "Priya Menon",
   "created": "2024-05-18T08:32",
   "incident": "2024-05-18T08:32",
   "desc": "The air conditioner in the reading hall on Floor 2 of the Central Library is not working. It’s very hot and uncomfortable to study.",
   "sla": 225,
   "note": "Facilities Office expects to fix it by tomorrow",
   "closed": null,
   "related": [
    "CC-2024-0122"
   ],
   "files": [
    {
     "name": "ac-photo-01.jpg",
     "size": "124 KB"
    },
    {
     "name": "ac-unit.jpg",
     "size": "98 KB"
    }
   ],
   "updates": [
    {
     "who": "Facilities Office (Administrator)",
     "ts": "2024-05-18T10:35",
     "text": "Thank you for reporting this issue. We have assigned it to our maintenance team for inspection."
    },
    {
     "who": "Facilities Office (Administrator)",
     "ts": "2024-05-18T14:45",
     "text": "Our maintenance team is working on the issue. We expect to resolve it by tomorrow."
    },
    {
     "who": "You (Student)",
     "ts": "2024-05-18T15:10",
     "text": "Thank you for the update. Please let me know once it’s resolved."
    }
   ],
   "activity": []
  },
  {
   "id": "CC-2024-0131",
   "title": "Wi-Fi not working in Block B",
   "category": "IT & Network",
   "location": "Block B",
   "priority": "Medium",
   "status": "In progress",
   "by": "Aisha Khan",
   "team": "IT Services",
   "assignee": "Anil Kumar",
   "created": "2024-05-12T16:15",
   "incident": "2024-05-12T16:15",
   "desc": "The Wi-Fi in Block B has been down since the morning. Students cannot connect to the campus network.",
   "sla": 320,
   "note": "IT Services is working on it",
   "closed": null,
   "related": [],
   "files": [],
   "updates": [
    {
     "who": "IT Services (Administrator)",
     "ts": "2024-05-12T17:05",
     "text": "Our network team is investigating the Block B access points."
    }
   ],
   "activity": []
  },
  {
   "id": "CC-2024-0128",
   "title": "Safety concern near Parking Lot 3",
   "category": "Security",
   "location": "Parking Lot 3",
   "priority": "Urgent",
   "status": "Open",
   "by": "Rahul Verma",
   "team": "Student Affairs",
   "assignee": "Jordan Lee",
   "created": "2024-05-10T15:12",
   "incident": "2024-05-10T15:12",
   "desc": "Poor lighting and suspicious activity reported near Parking Lot 3 after dark.",
   "sla": 160,
   "note": "",
   "closed": null,
   "related": [],
   "files": [],
   "updates": [],
   "activity": []
  },
  {
   "id": "CC-2024-0126",
   "title": "Street light not working near Gate 2",
   "category": "Maintenance",
   "location": "Gate 2",
   "priority": "Low",
   "status": "Open",
   "by": "Neha Rao",
   "team": "Facilities Office",
   "assignee": "Jordan Lee",
   "created": "2024-05-10T11:07",
   "incident": "2024-05-10T11:07",
   "desc": "The street light near Gate 2 has not worked for several days.",
   "sla": 635,
   "note": "",
   "closed": null,
   "related": [],
   "files": [],
   "updates": [],
   "activity": []
  },
  {
   "id": "CC-2024-0122",
   "title": "AC not cooling in Classroom 204",
   "category": "Facilities",
   "location": "Engineering Block · Room 204",
   "priority": "Medium",
   "status": "Open",
   "by": "Karan Shah",
   "team": "Facilities Office",
   "assignee": "Marcus Reed",
   "created": "2024-05-09T15:22",
   "incident": "2024-05-09T15:22",
   "desc": "The AC in Classroom 204 runs but does not cool the room.",
   "sla": 130,
   "note": "",
   "closed": null,
   "related": [
    "CC-2024-0142"
   ],
   "files": [],
   "updates": [],
   "activity": []
  },
  {
   "id": "CC-2024-0119",
   "title": "Printer not working in Admin Office",
   "category": "IT & Network",
   "location": "Admin Block",
   "priority": "Low",
   "status": "Resolved",
   "by": "Staff Desk",
   "team": "IT Services",
   "assignee": "Anil Kumar",
   "created": "2024-05-08T15:22",
   "incident": "2024-05-08T15:22",
   "desc": "The office printer shows a paper jam error and does not print.",
   "sla": null,
   "note": "",
   "closed": "2024-05-09T10:00",
   "related": [],
   "files": [],
   "updates": [],
   "activity": []
  },
  {
   "id": "CC-2024-0118",
   "title": "Broken projector in Seminar Hall",
   "category": "IT & Network",
   "location": "Seminar Hall",
   "priority": "Low",
   "status": "Open",
   "by": "Dr. Mehta",
   "team": "IT Services",
   "assignee": "Anil Kumar",
   "created": "2024-05-08T09:10",
   "incident": "2024-05-08T09:10",
   "desc": "The projector in the Seminar Hall does not turn on.",
   "sla": 400,
   "note": "",
   "closed": null,
   "related": [],
   "files": [],
   "updates": [],
   "activity": []
  },
  {
   "id": "CC-2024-0112",
   "title": "Overflowing dustbin near Canteen",
   "category": "Housekeeping",
   "location": "Cafeteria",
   "priority": "Low",
   "status": "Resolved",
   "by": "Sana Iqbal",
   "team": "Facilities Office",
   "assignee": "Priya Menon",
   "created": "2024-05-06T09:10",
   "incident": "2024-05-06T09:10",
   "desc": "The dustbin near the canteen entrance is overflowing.",
   "sla": null,
   "note": "",
   "closed": "2024-05-06T14:00",
   "related": [],
   "files": [],
   "updates": [],
   "activity": []
  },
  {
   "id": "CC-2024-0107",
   "title": "Broken bench in front of Library",
   "category": "Maintenance",
   "location": "Library Building",
   "priority": "Medium",
   "status": "In progress",
   "by": "Aman Gupta",
   "team": "Facilities Office",
   "assignee": "Marcus Reed",
   "created": "2024-05-03T17:56",
   "incident": "2024-05-03T17:56",
   "desc": "A bench in front of the Library is broken.",
   "sla": 485,
   "note": "",
   "closed": null,
   "related": [
    "CC-2024-0105"
   ],
   "files": [],
   "updates": [],
   "activity": []
  },
  {
   "id": "CC-2024-0105",
   "title": "Broken bench in front of Admin Block",
   "category": "Maintenance",
   "location": "Admin Block",
   "priority": "Low",
   "status": "Resolved",
   "by": "Aisha Khan",
   "team": "Facilities Office",
   "assignee": "Marcus Reed",
   "created": "2024-05-02T10:00",
   "incident": "2024-05-02T10:00",
   "desc": "A bench in front of the Admin Block is broken and unsafe to sit on.",
   "sla": null,
   "note": "Bench repaired",
   "closed": "2024-05-04T11:20",
   "related": [
    "CC-2024-0107"
   ],
   "files": [],
   "updates": [
    {
     "who": "Facilities Office (Administrator)",
     "ts": "2024-05-04T11:20",
     "text": "The bench has been repaired. Marking this complaint as resolved."
    }
   ],
   "activity": []
  },
  {
   "id": "CC-2024-0101",
   "title": "Broken window in Hostel C Room C-15",
   "category": "Hostel",
   "location": "Hostel C · Room C-15",
   "priority": "Low",
   "status": "Resolved",
   "by": "Aisha Khan",
   "team": "Hostel Management",
   "assignee": "Anita Pillai",
   "created": "2024-05-01T14:30",
   "incident": "2024-05-01T14:30",
   "desc": "The window glass in Room C-15 is cracked.",
   "sla": null,
   "note": "Window glass replaced",
   "closed": "2024-05-03T12:00",
   "related": [
    "CC-2024-0187",
    "CC-2024-0150"
   ],
   "files": [],
   "updates": [
    {
     "who": "Hostel Management (Administrator)",
     "ts": "2024-05-03T12:00",
     "text": "The window glass has been replaced."
    }
   ],
   "activity": []
  },
  {
   "id": "CC-2024-0090",
   "title": "Water dispenser not working in Hostel 2",
   "category": "Hostel",
   "location": "Hostel 2",
   "priority": "Low",
   "status": "Resolved",
   "by": "Aisha Khan",
   "team": "Hostel Management",
   "assignee": "Suresh Kamath",
   "created": "2024-04-28T11:00",
   "incident": "2024-04-28T11:00",
   "desc": "The water dispenser on the ground floor of Hostel 2 has stopped working.",
   "sla": null,
   "note": "Dispenser fixed on site",
   "closed": "2024-04-29T09:30",
   "related": [],
   "files": [],
   "updates": [
    {
     "who": "Hostel Management (Administrator)",
     "ts": "2024-04-29T09:30",
     "text": "The dispenser was repaired on site."
    }
   ],
   "activity": []
  },
  {
   "id": "CC-2024-0075",
   "title": "Cafeteria food quality issue",
   "category": "Mess & Food",
   "location": "Cafeteria",
   "priority": "Low",
   "status": "Closed",
   "by": "Aisha Khan",
   "team": "Hostel Management",
   "assignee": "Anita Pillai",
   "created": "2024-04-26T12:00",
   "incident": "2024-04-26T12:00",
   "desc": "The quality of food served at the cafeteria has dropped over the past week.",
   "sla": null,
   "note": "Closed after feedback from canteen",
   "closed": "2024-04-30T10:00",
   "related": [],
   "files": [],
   "updates": [
    {
     "who": "Hostel Management (Administrator)",
     "ts": "2024-04-30T10:00",
     "text": "We shared your feedback with the canteen team. Closing this complaint."
    }
   ],
   "activity": []
  }
 ]
};
