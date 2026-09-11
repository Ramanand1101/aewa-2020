// Uttar Pradesh's 20 revenue divisions and the districts under each — mirrors
// backend/src/lib/divisions.js. District spellings match District.name in the DB.
export const UP_DIVISIONS = {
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
};

export const DIVISION_NAMES = Object.keys(UP_DIVISIONS);
