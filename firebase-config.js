// פרטי הפרויקט ב-Firebase. המידע הזה לא סודי: הוא נשלח לכל דפדפן.
// ההגנה על הנתונים היא בכללי האבטחה (firestore.rules).
export const firebaseConfig = {
  apiKey: "AIzaSyA4uhMExj3I2dBCOHVvxbdxiVHOnZusZdw",
  authDomain: "maslul-1b3c9.firebaseapp.com",
  projectId: "maslul-1b3c9",
  messagingSenderId: "771545153681",
  appId: "1:771545153681:web:3c86cccfa0bfe5f3163f30"
};

// מודלים של Gemini למשוב AI, לפי סדר העדפה. אם הראשון לא זמין, האפליקציה עוברת לבא.
export const aiModels = ['gemini-flash-latest', 'gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-flash-lite-latest'];

// התראות Push. url = כתובת השרת ב-Cloudflare (push-worker), vapidKey = מפתח Web Push מ-Firebase (ציבורי, לא סודי).
// כל עוד הם ריקים, כפתור ההתראות לא מופיע והאפליקציה עובדת כרגיל.
export const pushConfig = { url: 'https://maslul-push.ameenhigaze.workers.dev/', vapidKey: 'BLI0fPyLIf2paroRYaDolLwythioAM7JyccidxEmAzlPB8GcM1iAVyuEfOFNTmJbidrsfXLnuOAfAX2S_5jfXSA' };

// App Check (הגנה מפני גישה שלא מהאפליקציה). siteKey = מפתח האתר של reCAPTCHA v3 (ציבורי, לא סודי). ריק = כבוי.
export const appCheck = { siteKey: '6LfIEFcuAAAAAG7nJBBiKxqA7XUfXIY7H6Ig4O38' };
