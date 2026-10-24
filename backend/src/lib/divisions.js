// Official revenue divisions (sambhag/pramandal/mandal) for every state this
// app currently has districts seeded for, and the districts under each.
// District spellings match District.name exactly as already in the DB —
// each state's district count here has been checked to add up to the full
// count in the DB, so no district is left without a division and no name
// is a stray typo. Punjab isn't listed: it has zero District rows yet, so
// there's nothing to stamp a division onto until districts are added.
const STATE_DIVISIONS = {
  "Uttar Pradesh": {
    Ayodhya: ["Ambedkar Nagar", "Sultanpur", "Ayodhya", "Amethi"],
    Basti: ["Basti", "Sant Kabir Nagar", "Siddharthnagar"],
    Gorakhpur: ["Gorakhpur", "Kushinagar", "Maharajganj", "Deoria"],
    Devipatan: ["Bahraich", "Gonda", "Balrampur", "Shravasti"],
    Azamgarh: ["Azamgarh", "Mau", "Ballia"],
    Varanasi: ["Varanasi", "Chandauli", "Ghazipur", "Jaunpur"],
    Mirzapur: ["Mirzapur", "Bhadohi", "Sonbhadra"],
    Prayagraj: ["Prayagraj", "Kaushambi", "Fatehpur", "Pratapgarh"],
    "Chitrakoot Dham": ["Banda", "Chitrakoot", "Hamirpur", "Mahoba"],
    Jhansi: ["Jhansi", "Jalaun", "Lalitpur"],
    Lucknow: ["Lucknow", "Unnao", "Raebareli"],
    Sitapur: ["Barabanki", "Sitapur", "Lakhimpur Kheri"],
    Kanpur: ["Kanpur Nagar", "Kanpur Dehat", "Etawah", "Auraiya"],
    Kannauj: ["Farrukhabad", "Kannauj", "Hardoi"],
    Agra: ["Agra", "Firozabad", "Mainpuri", "Mathura"],
    Bareilly: ["Bareilly", "Budaun", "Pilibhit", "Shahjahanpur"],
    Aligarh: ["Aligarh", "Etah", "Hathras", "Kasganj"],
    Meerut: ["Meerut", "Bulandshahr", "Ghaziabad", "Hapur", "Baghpat", "Gautam Buddh Nagar"],
    Moradabad: ["Moradabad", "Sambhal", "Bijnor", "Rampur", "Amroha"],
    Saharanpur: ["Saharanpur", "Muzaffarnagar", "Shamli"]
  },

  Bihar: {
    Patna: ["Patna", "Bhojpur", "Buxar", "Kaimur", "Rohtas", "Nalanda"],
    Magadh: ["Gaya", "Aurangabad", "Nawada", "Arwal", "Jehanabad"],
    Saran: ["Saran", "Siwan", "Gopalganj"],
    Tirhut: ["Muzaffarpur", "Sitamarhi", "Sheohar", "East Champaran", "West Champaran", "Vaishali"],
    Darbhanga: ["Darbhanga", "Madhubani", "Samastipur"],
    Kosi: ["Saharsa", "Supaul", "Madhepura"],
    Purnia: ["Purnia", "Katihar", "Kishanganj", "Araria"],
    Bhagalpur: ["Bhagalpur", "Banka"],
    Munger: ["Munger", "Begusarai", "Khagaria", "Lakhisarai", "Sheikhpura", "Jamui"]
  },

  "Madhya Pradesh": {
    Bhopal: ["Bhopal", "Raisen", "Rajgarh", "Sehore", "Vidisha"],
    Indore: ["Indore", "Alirajpur", "Barwani", "Burhanpur", "Dhar", "Jhabua", "Khandwa", "Khargone"],
    Ujjain: ["Ujjain", "Agar Malwa", "Dewas", "Mandsaur", "Neemuch", "Ratlam", "Shajapur"],
    Gwalior: ["Gwalior", "Ashoknagar", "Datia", "Guna", "Shivpuri"],
    Chambal: ["Morena", "Bhind", "Sheopur"],
    Sagar: ["Sagar", "Chhatarpur", "Damoh", "Panna", "Tikamgarh"],
    Rewa: ["Rewa", "Satna", "Sidhi", "Singrauli"],
    Shahdol: ["Shahdol", "Anuppur", "Umaria"],
    Jabalpur: ["Jabalpur", "Balaghat", "Chhindwara", "Dindori", "Katni", "Mandla", "Narsinghpur", "Seoni"],
    Narmadapuram: ["Hoshangabad", "Betul", "Harda"]
  },

  // Classic 7-sambhag structure matching the stable 33-district map (the
  // 2023 50-district reorganisation was rolled back by the state in Dec 2024).
  Rajasthan: {
    Jaipur: ["Jaipur", "Alwar", "Dausa", "Sikar", "Jhunjhunu"],
    Jodhpur: ["Jodhpur", "Barmer", "Jaisalmer", "Jalore", "Sirohi", "Pali"],
    Bikaner: ["Bikaner", "Churu", "Sri Ganganagar", "Hanumangarh"],
    Ajmer: ["Ajmer", "Bhilwara", "Nagaur", "Tonk"],
    Kota: ["Kota", "Baran", "Bundi", "Jhalawar"],
    Bharatpur: ["Bharatpur", "Dholpur", "Karauli", "Sawai Madhopur"],
    Udaipur: ["Udaipur", "Banswara", "Chittorgarh", "Dungarpur", "Pratapgarh", "Rajsamand"]
  },

  Haryana: {
    Ambala: ["Ambala", "Panchkula", "Kurukshetra", "Yamunanagar"],
    Karnal: ["Karnal", "Kaithal", "Panipat"],
    Rohtak: ["Rohtak", "Jhajjar", "Sonipat", "Charkhi Dadri"],
    Hisar: ["Hisar", "Bhiwani", "Fatehabad", "Jind", "Sirsa"],
    Gurugram: ["Gurgaon", "Rewari", "Mahendragarh", "Mewat"],
    Faridabad: ["Faridabad", "Palwal"]
  },

  Uttarakhand: {
    Garhwal: ["Dehradun", "Haridwar", "Pauri Garhwal", "Tehri Garhwal", "Uttarkashi", "Chamoli", "Rudraprayag"],
    Kumaon: ["Almora", "Bageshwar", "Champawat", "Nainital", "Pithoragarh", "Udham Singh Nagar"]
  },

  Chhattisgarh: {
    Raipur: ["Raipur", "Baloda Bazar", "Dhamtari", "Mahasamund", "Gariyaband"],
    Durg: ["Durg", "Balod", "Bemetara", "Kabirdham", "Rajnandgaon"],
    Bilaspur: ["Bilaspur", "Janjgir-Champa", "Korba", "Mungeli", "Raigarh"],
    Bastar: ["Bastar", "Kanker", "Kondagaon", "Dantewada", "Sukma", "Bijapur", "Narayanpur"],
    Surguja: ["Surguja", "Balrampur", "Jashpur", "Korea", "Surajpur"]
  },

  Jharkhand: {
    Palamu: ["Palamu", "Garhwa", "Latehar"],
    "North Chotanagpur": ["Chatra", "Hazaribag", "Koderma", "Giridih", "Ramgarh", "Bokaro", "Dhanbad"],
    Kolhan: ["East Singhbhum", "Seraikela-Kharsawan", "West Singhbhum"],
    "South Chotanagpur": ["Ranchi", "Khunti", "Gumla", "Simdega", "Lohardaga"],
    "Santhal Pargana": ["Dumka", "Deoghar", "Godda", "Sahibganj", "Pakur", "Jamtara"]
  },

  // Standard 5-division structure.
  "West Bengal": {
    Presidency: ["Kolkata", "Howrah", "Hooghly", "North 24 Parganas", "South 24 Parganas", "Nadia", "Murshidabad"],
    Burdwan: ["Paschim Bardhaman", "Purba Bardhaman", "Birbhum", "Bankura", "Purulia"],
    Jalpaiguri: ["Jalpaiguri", "Darjeeling", "Kalimpong", "Alipurduar", "Cooch Behar"],
    Malda: ["Malda", "Uttar Dinajpur", "Dakshin Dinajpur"],
    Medinipur: ["Purba Medinipur", "Paschim Medinipur", "Jhargram"]
  }
};

// Back-compat named export — UP alone, as the original seed script used it.
const UP_DIVISIONS = STATE_DIVISIONS["Uttar Pradesh"];

module.exports = { STATE_DIVISIONS, UP_DIVISIONS };
