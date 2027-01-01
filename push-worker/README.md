# התראות Push: הגדרה (פעם אחת, כ-20 דקות)

הקוד מוכן ונבדק. נשאר לחבר שלושה דברים שרק בעל החשבונות יכול לעשות: Firebase, Cloudflare ופרסום החוקים.
עד שזה מוגדר, האפליקציה עובדת כרגיל, וכפתור ההתראות פשוט לא מופיע.

## מה מקבלים

| מי | מתי |
|---|---|
| תלמיד | המורה בדק תרגיל (כולל בדיקה אוטומטית), המורה הגיב לתשובה בקורס, הודעה לכיתה, קורס חדש |
| מורה | תלמיד מגיש, מבקש עזרה, מבקש להצטרף, סיים קורס, הגיש מבחן, הודעה בלוח (לפי ההגדרות שכבר קיימות) |
| מנהל | מורה חדש מבקש להצטרף |

עובד בדפדפן במחשב ובאנדרואיד, **באייפון אחרי "הוסף למסך הבית"** (iOS 16.4 ומעלה), ובאפליקציה מהחנות.

## שלב 1: חוקי האבטחה
יש חוק חדש (`push`). מדביקים את הקובץ המעודכן כמו תמיד:
https://github.com/ameenhigaze/maslul-lemida/blob/main/firestore.rules → https://console.firebase.google.com/project/maslul-1b3c9/firestore/rules → Publish.

## שלב 2: Firebase, שני דברים

**א. מפתח Web Push (ציבורי, לא סודי):**
https://console.firebase.google.com/project/maslul-1b3c9/settings/cloudmessaging
← למטה, **Web configuration** ← **Web Push certificates** ← **Generate key pair**.
מעתיקים את המפתח (מחרוזת ארוכה שמתחילה בדרך כלל ב-B) ושולחים לי בצ'אט. אין בעיה לשלוח אותו: הוא ציבורי.

**ב. מפתח של חשבון שירות (סודי!):**
https://console.firebase.google.com/project/maslul-1b3c9/settings/serviceaccounts/adminsdk
← **Generate new private key** ← יורד קובץ JSON.
⚠️ **את הקובץ הזה לא שולחים לאף אחד, גם לא אליי בצ'אט.** הוא נכנס רק ל-Cloudflare, בשלב 3.

## שלב 3: Cloudflare (חינם, בלי כרטיס אשראי)
1. נרשמים: https://dash.cloudflare.com/sign-up
2. **Workers & Pages** ← **Create** ← **Create Worker** ← שם: `maslul-push` ← **Deploy**.
3. **Edit code** ← מוחקים את הכול ומדביקים את התוכן של הקובץ:
   https://raw.githubusercontent.com/ameenhigaze/maslul-lemida/main/push-worker/worker.js
   ← **Deploy**.
4. חוזרים ל-Worker ← **Settings** ← **Variables and Secrets** ← **Add**:
   - `PROJECT_ID`, סוג **Text**, ערך: `maslul-1b3c9`
   - `SERVICE_ACCOUNT`, סוג **Secret**, ערך: **כל התוכן** של קובץ ה-JSON משלב 2ב (פותחים אותו בפנקס רשימות, מעתיקים הכול)
   ← **Deploy**.
5. מעתיקים את כתובת ה-Worker (למשל `https://maslul-push.שם-החשבון.workers.dev`) ושולחים לי. הכתובת לא סודית.

כשאקבל את המפתח משלב 2א ואת הכתובת משלב 3, אכניס אותם ל-`firebase-config.js` ואעלה גרסה.
בדיקה: פותחים את הכתובת בדפדפן. אמורים לראות `{"ok":true,"service":"maslul push"}`.

## שלב 4: באפליקציה מהחנות (כשמגיעים לשם)
**אנדרואיד:** https://console.firebase.google.com/project/maslul-1b3c9/settings/general ← **Add app** ← Android ← package name: `io.github.ameenhigaze.maslul` ← מורידים את `google-services.json` ושולחים לי (הוא לא סודי), או שמים אותו ב-`native/android/app/`.

**אייפון** (דורש חשבון Apple Developer):
1. https://developer.apple.com/account/resources/authkeys/list ← **+** ← מסמנים **Apple Push Notifications service (APNs)** ← מורידים את קובץ ה-`.p8` (אפשר להוריד פעם אחת בלבד!) ורושמים את ה-Key ID ואת ה-Team ID.
2. ב-Firebase: ‏Cloud Messaging ← **Apple app configuration** ← מעלים את קובץ ה-`.p8` עם ה-Key ID וה-Team ID.
3. ב-Firebase: ‏**Add app** ← iOS ← Bundle ID: `io.github.ameenhigaze.maslul` ← מורידים את `GoogleService-Info.plist` ושמים אותו ב-`native/ios/App/App/`.
4. ב-Xcode: ‏**Signing & Capabilities** ← **+ Capability** ← **Push Notifications**, ועוד **Background Modes** ← מסמנים **Remote notifications**.

## איך זה עובד ומה מוגן
- כל מכשיר שמפעיל התראות שומר את כתובת ה-Push שלו ב-`push/{uid}`. רק המשתמש עצמו יכול לקרוא אותה (חוקי האבטחה; נבדק).
- השליחה עוברת דרך ה-Worker, שבודק את החתימה של המשתמש מול Google, ושולח רק אם מותר: מורה לתלמידים בכיתות שלו, תלמיד למורה שלו, מורים למנהל, המנהל לכולם. תלמיד לא יכול לשלוח לתלמיד אחר.
- כתובות של מכשירים שכבר לא פעילים נמחקות לבד.
- המסלול החינמי של Cloudflare מאפשר 100,000 בקשות ביום. כיתה שלמה משתמשת בכמה עשרות.

## בדיקות
- `node tests/push-worker/worker.test.mjs`: חתימה אמיתית (RS256), טוקן מזויף/פג תוקף/של פרויקט אחר, הרשאות, התחברות חשבון השירות.
- `tests/e2e/push-notifications.js`: מורה ותלמיד מפעילים התראות, הודעה/קורס/בקשת עזרה מגיעים לנמען הנכון, חסימה של תלמיד→תלמיד, מחיקת כתובת שלא עובדת, כיבוי.
