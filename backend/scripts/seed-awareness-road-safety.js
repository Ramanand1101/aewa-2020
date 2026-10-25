/**
 * One-off: create the road-safety awareness post supplied by a Board of
 * Patron member (Hindi original + an English translation), so it goes live
 * bilingually without hand-typing it through the admin UI.
 *
 *   node scripts/seed-awareness-road-safety.js
 */
require("dotenv").config();
const prisma = require("../src/prisma");

const BODY_HI = `🚦 सड़क सुरक्षा – आपकी सुरक्षा, आपके परिवार की खुशी

कृषि क्षेत्र के सभी सेल्स/मार्केटिंग कर्मचारियों से विशेष अपील

कृषि क्षेत्र में कार्यरत अधिकांश सेल्स कर्मचारी प्रतिदिन बाइक या चारपहिया वाहन से लंबी दूरी तय करते हैं। दुर्भाग्यवश, हर वर्ष सड़क दुर्घटनाओं में कई कर्मचारी घायल होते हैं और कुछ अनमोल जीवन भी खो देते हैं।

याद रखें, आपका जीवन अनमोल है। आपकी सुरक्षित घर वापसी आपके परिवार की सबसे बड़ी खुशी है। कोई भी टारगेट, मीटिंग या काम आपकी जान से बढ़कर नहीं है।

🛑 सड़क सुरक्षा के 10 महत्वपूर्ण नियम

1. हेलमेट अनिवार्य: दोपहिया वाहन चलाते समय हमेशा अच्छी गुणवत्ता वाला ISI-मार्क हेलमेट पहनें और उसकी स्ट्रैप बाँधें।
2. सीट बेल्ट लगाएँ: चारपहिया वाहन में आगे और पीछे बैठने वाले सभी लोग सीट बेल्ट का उपयोग करें।
3. मोबाइल से दूरी: वाहन चलाते समय फोन पर बात न करें और न ही मैसेज देखें। जरूरत पड़ने पर सुरक्षित स्थान पर रुकें।
4. गति पर नियंत्रण: निर्धारित गति सीमा का पालन करें। समय पर पहुँचने की जल्दबाजी में अपनी जान जोखिम में न डालें।
5. थकान में ड्राइविंग नहीं: लंबी यात्रा के दौरान नियमित ब्रेक लें। नींद या थकान महसूस होने पर वाहन रोककर आराम करें।
6. नशे में वाहन न चलाएँ: शराब या नशीले पदार्थों के प्रभाव में ड्राइविंग बिल्कुल न करें।
7. ओवरटेक में सावधानी: गलत दिशा से ओवरटेक न करें। मोड़, चौराहे और कम दृश्यता वाले स्थानों पर विशेष सतर्क रहें।
8. वाहन की नियमित जाँच: ब्रेक, टायर, लाइट, इंडिकेटर और अन्य जरूरी उपकरणों की जाँच करें।
9. मौसम के अनुसार सावधानी: बारिश, कोहरा और खराब सड़कों पर गति कम रखें तथा सुरक्षित दूरी बनाए रखें।
10. ट्रैफिक नियमों का पालन: हेलमेट, सीट बेल्ट, ट्रैफिक सिग्नल और सड़क संकेतों का पालन करें। बाइक चलाते समय तीन लोगों को न बैठाएँ।

❤️ हमारा संकल्प

- सुरक्षित ड्राइविंग को अपनी दैनिक कार्यशैली का हिस्सा बनाएँ।
- अपने सहकर्मियों को भी सड़क सुरक्षा के प्रति जागरूक करें।
- कंपनियाँ और प्रबंधक कर्मचारियों पर समय पर पहुँचने या लक्ष्य पूरा करने का ऐसा दबाव न बनाएँ, जिससे वे असुरक्षित ड्राइविंग करने को मजबूर हों।

एक छोटी-सी लापरवाही पूरे परिवार की जिंदगी बिगड़ सकती है।

🙏 संदेश

"सुरक्षित चलें, सुरक्षित पहुँचें — क्योंकि घर पर कोई आपका इंतजार कर रहा है।"

सड़क सुरक्षा केवल नियम नहीं, जीवन बचाने की जिम्मेदारी है।`;

const BODY_EN = `🚦 Road Safety – Your Safety, Your Family's Happiness

A special appeal to all sales/marketing staff in the agriculture sector

Most sales employees working in the agriculture sector travel long distances every day by two-wheeler or four-wheeler. Unfortunately, every year many employees are injured in road accidents, and some lose their precious lives.

Remember, your life is priceless. Your safe return home is your family's greatest happiness. No target, meeting, or task is worth more than your life.

🛑 10 Important Road Safety Rules

1. Helmet is mandatory: Always wear a good-quality, ISI-marked helmet while riding a two-wheeler, and fasten the strap.
2. Wear your seat belt: Everyone in a four-wheeler, front and back, should use a seat belt.
3. Stay off the phone: Don't talk or check messages while driving — pull over to a safe spot first if you need to.
4. Control your speed: Follow the posted speed limit. Don't risk your life trying to save a few minutes.
5. Don't drive while tired: Take regular breaks on long journeys. Stop and rest if you feel sleepy or fatigued.
6. Never drive under the influence: Never drive after consuming alcohol or any intoxicant.
7. Overtake carefully: Never overtake from the wrong side. Stay extra alert at turns, intersections, and low-visibility spots.
8. Check your vehicle regularly: Check brakes, tyres, lights, indicators, and other essential equipment.
9. Be careful in bad weather: Slow down and keep a safe distance in rain, fog, and on poor roads.
10. Follow traffic rules: Follow helmet, seat belt, traffic signal, and road sign rules. Never carry three people on a two-wheeler.

❤️ Our Commitment

- Make safe driving part of your everyday work routine.
- Help make your colleagues aware of road safety too.
- Companies and managers should never pressure employees to reach on time or hit targets in a way that forces unsafe driving.

A single moment of carelessness can upend an entire family's life.

🙏 Our Message

"Drive safe, reach safe — because someone is waiting for you at home."

Road safety isn't just a rule, it's a responsibility to save lives.`;

async function main() {
  const max = await prisma.awarenessPost.aggregate({ _max: { order: true } });
  const post = await prisma.awarenessPost.create({
    data: {
      titleHi: "कर्मचारी सुरक्षा एवं कल्याण",
      titleEn: "Employee Safety & Welfare",
      bodyHi: BODY_HI,
      bodyEn: BODY_EN,
      author: "राजेश कुमार (Rajesh Kumar)",
      authorTitleHi: "बोर्ड ऑफ पैट्रन सदस्य",
      authorTitleEn: "Board of Patron Member",
      active: true,
      order: (max._max.order ?? -1) + 1
    }
  });
  console.log("Created:", post.id, post.titleEn);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
