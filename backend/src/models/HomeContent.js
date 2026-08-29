const mongoose = require("mongoose");

/**
 * Singleton document holding the editable text for the homepage "About"
 * section (image slides for that section live in SiteSlide, section:"about").
 * Defaults match the copy the homepage originally shipped with.
 */
const HomeContentSchema = new mongoose.Schema(
  {
    aboutEyebrowHi: { type: String, default: "हमारे बारे में", trim: true },
    aboutEyebrowEn: { type: String, default: "ABOUT US", trim: true },
    aboutHeading1Hi: { type: String, default: "प्रत्येक पात्र कृषि कर्मचारियों को मिले", trim: true },
    aboutHeading1En: { type: String, default: "Every Eligible Agriculture Employee", trim: true },
    aboutHeading2Hi: { type: String, default: "सुरक्षा का भरोसा", trim: true },
    aboutHeading2En: { type: String, default: "Deserves Security", trim: true },
    aboutTextHi: {
      type: String,
      trim: true,
      default:
        'एग्रीकल्चर एम्प्लॉई वेलफेयर एसोसिएशन (AEWA) की शुरुआत "सेवा परमो धर्मः" की भावना से हुई। "हम सबका, हम सबके लिए, हम सबके द्वारा" के समभाव से कृषि क्षेत्र से जुड़े पात्र कर्मचारियों की आकस्मिक मृत्यु, गंभीर बीमारी और बेटियों की शादी में आर्थिक सहायता प्रदान करने के उद्देश्य से यह टीम कार्यरत है। हर जिले में सक्रिय टीमें कृषि क्षेत्र से जुड़े सदस्यों की सहायता के लिए हमेशा तैयार रहती हैं।'
    },
    aboutTextEn: {
      type: String,
      trim: true,
      default:
        'Agriculture Employee Welfare Association (AEWA) began with the spirit of "service is the highest duty." Guided by the ideal "of all, for all, by all," the team works to provide financial assistance to eligible agriculture-sector employees in cases of sudden death, serious illness, and daughters\' weddings. Active teams in every district are always ready to help members connected with the agriculture sector.'
    },

    // "Areas we work in" causes grid: eyebrow, heading and the four card
    // titles (card images live in SiteSlide, sections "cause1".."cause4").
    causesEyebrowHi: { type: String, default: "हमारे कार्यक्षेत्र", trim: true },
    causesEyebrowEn: { type: String, default: "OUR CAUSES", trim: true },
    causesHeadingHi: { type: String, default: "जिन क्षेत्रों में हम कार्यरत हैं", trim: true },
    causesHeadingEn: { type: String, default: "Areas We Work In", trim: true },
    cause1TitleHi: { type: String, default: "आकस्मिक मृत्यु सहायता", trim: true },
    cause1TitleEn: { type: String, default: "Sudden Death Assistance", trim: true },
    cause2TitleHi: { type: String, default: "कन्यादान योजना", trim: true },
    cause2TitleEn: { type: String, default: "Kanyadan Scheme", trim: true },
    cause3TitleHi: { type: String, default: "मेडिकल सहायता", trim: true },
    cause3TitleEn: { type: String, default: "Medical Assistance", trim: true },
    cause4TitleHi: { type: String, default: "व्यवस्था शुल्क सदस्यता", trim: true },
    cause4TitleEn: { type: String, default: "Vyawastha Shulk Membership", trim: true }
  },
  { timestamps: true }
);

HomeContentSchema.statics.getSingleton = async function () {
  let doc = await this.findOne();
  if (!doc) doc = await this.create({});
  return doc;
};

module.exports = mongoose.models.HomeContent || mongoose.model("HomeContent", HomeContentSchema);
