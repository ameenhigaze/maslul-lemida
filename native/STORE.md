# מסלול למידה בחנויות: App Store ו-Google Play

התיקייה `native` עוטפת את האפליקציה כאפליקציה אמיתית לטלפון (Capacitor). הקבצים של האפליקציה **נארזים בתוכה**, ולא רק קישור לאתר, כי אפל דוחה אפליקציות שהן רק קישור לאתר.

מה כבר מוכן:

| | סטטוס |
|---|---|
| פרויקט אנדרואיד (`native/android`) | ✅ נבנה ונבדק: APK לבדיקה ו-AAB לחנות |
| פרויקט אייפון (`native/ios`) | ✅ נוצר. הבנייה דורשת Mac עם Xcode, או שירות בנייה בענן (ראו בהמשך) |
| אייקונים ומסך פתיחה | ✅ כל הגדלים, לשתי הפלטפורמות (`native/assets`) |
| צילומי מסך לחנות | ✅ `native/store/screenshots/ios` (1290×2796) ו-`native/store/screenshots/android` (1080×2160) |
| מחיקת חשבון מתוך האפליקציה | ✅ (אפל וגוגל דורשות) |
| מדיניות פרטיות ותנאי שימוש | ✅ https://ameenhigaze.github.io/maslul-lemida/privacy.html · https://ameenhigaze.github.io/maslul-lemida/terms.html |
| התנהגות של אפליקציה | ✅ כפתור "חזור" באנדרואיד, צבע שורת המצב, בלי טיפ "הוסף למסך הבית" |

פרטי האפליקציה: מזהה `io.github.ameenhigaze.maslul`, שם "מסלול למידה", גרסה 1.0 (1).

---

## שלב 1: חשבונות מפתח (רק אתה יכול)

- **Google Play Console**: ‏25$ פעם אחת. https://play.google.com/console
  חשבון אישי חדש צריך **בדיקה סגורה עם 12 בודקים במשך 14 יום** לפני פרסום לכולם. תלמידים ומורים יכולים להיות הבודקים.
- **Apple Developer Program**: ‏99$ לשנה. https://developer.apple.com/programs/enroll
  האישור לוקח בדרך כלל יום עד יומיים.

## שלב 2: אנדרואיד

### הדרך הקלה: Android Studio
1. מתקינים Android Studio (חינם): https://developer.android.com/studio
2. מורידים את הפרויקט מ-GitHub, ופותחים ב-Android Studio את התיקייה `native/android`.
3. לפני כן, בתיקייה `native`, מריצים: `npm install` ואז `npm run sync` (מעתיק את הגרסה העדכנית של האפליקציה פנימה).
4. ב-Android Studio: ‏**Build ← Generate Signed App Bundle or APK ← Android App Bundle**. שם יוצרים **מפתח העלאה** (keystore) חדש.
   ⚠️ **שומרים את קובץ המפתח ואת הסיסמה במקום בטוח (למשל Google Drive).** בלי המפתח אי אפשר לעדכן את האפליקציה בעתיד.
5. הקובץ שנוצר (`app-release.aab`) מועלה ב-Play Console.

### הדרך עם שורת פקודה
```bash
keytool -genkeypair -v -keystore maslul-upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
```
יוצרים את `native/android/keystore.properties` (הקובץ לא נשמר ב-git):
```
storeFile=/הנתיב/אל/maslul-upload.jks
storePassword=...
keyAlias=upload
keyPassword=...
```
ואז: `cd native && npm run android:release`. הקובץ נוצר ב-`android/app/build/outputs/bundle/release/app-release.aab`.

בכל עדכון: מעלים את `versionCode` (ואת `versionName`) בקובץ `native/android/app/build.gradle`.

## שלב 3: אייפון

בנייה לאייפון דורשת את Xcode, שעובד רק על Mac. שתי אפשרויות:
- **יש Mac**: בתיקייה `native` מריצים `npm install` ו-`npx cap sync ios`, פותחים את `native/ios/App/App.xcodeproj` ב-Xcode, בוחרים את הצוות (Team) של חשבון המפתח, ואז **Product ← Archive ← Distribute App ← App Store Connect**.
- **אין Mac**: שירות בנייה בענן כמו Codemagic (יש מסלול חינמי) בונה ומעלה ל-App Store Connect ישירות מ-GitHub.

## שלב 4: דף האפליקציה בחנות

**שם** (עד 30 תווים): מסלול למידה

**כותרת משנה, App Store** (עד 30): תכנות ואלקטרוניקה, שלב אחר שלב

**תיאור קצר, Google Play** (עד 80):
לומדים C# ואלקטרוניקה שלב אחרי שלב: קורסים, תרגול עם משוב מיידי והרצת קוד.

**תיאור מלא:**
> מסלול למידה היא אפליקציה לכיתה: המורה פותח כיתה, התלמידים מצטרפים עם קוד, וכולם לומדים באותו מסלול.
>
> לתלמידים:
> • קורסים קצרים ב-C# ובאלקטרוניקה, עם הסברים, איורים וסימולציות.
> • תרגול עם מספרים שמשתנים לכל תלמיד, ומשוב מיידי שמסביר איפה הטעות.
> • כתיבה והרצה של קוד C# בתוך האפליקציה, גם עם קלט.
> • מבחנים בסגנון בגרות, עם שעון, ודוח לפי נושא אחרי ההגשה.
> • רצף ימי למידה, תגים, ו"החודש שלי".
> • עובדת גם בלי אינטרנט: התשובות נשלחות כשהחיבור חוזר.
>
> למורים:
> • פתיחת כיתות, אישור תלמידים ושליחת קורסים בלחיצה.
> • בדיקת תשובות עם הערות מהירות, וקיבוץ של תשובות זהות.
> • לוח משותף לשיחה עם תלמיד, ושמירת הלוח.
> • סיכום שבועי, דוח חודשי לכל תלמיד להדפסה או לשליחה להורים, וייצוא ציונים לאקסל.
>
> מצב כהה, תמיכה בקורא מסך, ובלי פרסומות.

**מילות מפתח, App Store** (עד 100 תווים, עם פסיקים ובלי רווחים):
`C#,תכנות,אלקטרוניקה,בגרות,מורה,כיתה,תרגול,לולאות,מערכים,חשמל,פנאומטיקה,תיכון,משוב,שיעורי בית`

**קטגוריה**: חינוך (Education). **דירוג גיל**: 4+ (אפל) / כולם (גוגל). לא לסמן "אפליקציה לילדים": האפליקציה לתיכון, וההגדרה הזאת מוסיפה דרישות מחמירות.

**כתובת תמיכה**: https://ameenhigaze.github.io/maslul-lemida/ · **מדיניות פרטיות**: https://ameenhigaze.github.io/maslul-lemida/privacy.html

## שלב 5: טופסי הפרטיות

**אפל (App Privacy)** וגוגל (Data safety), אותן תשובות:

| מידע | נאסף? | למה | מקושר למשתמש | מעקב/פרסום |
|---|---|---|---|---|
| שם | כן | תפקוד האפליקציה (המורה רואה מי התלמיד) | כן | לא |
| מזהה משתמש (שם משתמש) | כן | תפקוד האפליקציה, כניסה לחשבון | כן | לא |
| תוכן שהמשתמש יוצר (תשובות, קוד, ציורים בלוח, הודעות למורה) | כן | תפקוד האפליקציה | כן | לא |
| נתוני שימוש (התקדמות בקורסים, ימי למידה) | כן | תפקוד האפליקציה | כן | לא |
| מיקום, אנשי קשר, תמונות, מידע פיננסי, בריאות | לא | | | |

- המידע מוצפן בזמן ההעברה: **כן**.
- אפשר למחוק את החשבון ואת כל המידע: **כן, מתוך האפליקציה** (החשבון שלי ← מחיקת החשבון).
- המידע לא נמכר, ולא משמש לפרסום או למעקב.
- ספקי שירות: Google Firebase (שמירת הנתונים וכניסה לחשבון), Google Gemini (רק למורה, ליצירת חומר), ntfy.sh (התראות למורה, רק אם הפעיל אותן).

## שלב 6: הערות לבודקים וחשבונות הדגמה

הבודקים של אפל וגוגל חייבים להיכנס לאפליקציה. לפני השליחה:
1. באפליקציה עצמה פותחים **חשבון מורה להדגמה** (למשל `review_teacher`) וכיתת הדגמה עם קורס אחד.
2. פותחים **חשבון תלמיד להדגמה** (למשל `review_student`), מצטרפים לכיתה עם הקוד, ומאשרים אותו מחשבון המורה.
3. עונים על כמה שאלות בחשבון התלמיד, כדי שיהיה מה לראות.

נוסח להערות לבודק (App Review Notes / גישה לאפליקציה ב-Play):
> This is a classroom app for high-school programming and electronics (Hebrew, right-to-left).
> Teacher demo account: review_teacher / (password)
> Student demo account: review_student / (password)
> The student account is already in a demo class with a course. Students learn step by step, practice with instant feedback and can write and run C# code inside the app. Teachers create classes, approve students, review answers and get weekly and monthly reports.
> Account deletion: My account (החשבון שלי) → Delete account.

## כדאי לדעת לפני השליחה לאפל

- **כלל 4.2 של אפל** (פונקציונליות מינימלית) דוחה לפעמים אפליקציות שנראות כמו אתר עטוף. מה שעוזר כאן: הקבצים ארוזים באפליקציה, עובדת בלי אינטרנט, מריצה קוד, כפתורי מערכת. יש גם **התראות Push אמיתיות** (ההגדרה ב-`push-worker/README.md`, כולל שלב לאפליקציה מהחנות).
- **גרסה חדשה של האפליקציה**: שינויים באתר (GitHub Pages) **לא** מגיעים לאפליקציה מהחנות מעצמם, כי הקבצים ארוזים בה. אחרי שינוי: `npm run sync`, מעלים את מספר הגרסה, בונים ומעלים לחנות.

## צילומי מסך מחדש

עם האמולטור של Firebase ושרת מקומי על פורט 5173 (כמו בבדיקות):
```bash
node native/store/make-shots.js ios
```
```bash
node native/store/make-shots.js android
```
הצילומים נעשים על כיתת הדגמה באמולטור, לא על נתונים אמיתיים.
