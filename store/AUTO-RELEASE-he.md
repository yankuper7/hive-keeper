# העלאה אוטומטית לחנויות – איך זה עובד

**במשפט אחד:** כשמסמנים גרסה חדשה בגיטהאב, המחשבים של גיטהאב (גם מק, ולכן לא צריך מק משלך) בונים את האפליקציה, חותמים עליה ומעלים אותה לבדיקה בגוגל פליי ובאפל. כדי שזה יעבוד, צריך להכניס פעם אחת את "המפתחות" של החשבונות שלך לכספת הסודות של גיטהאב.

כבר עובד היום, גם בלי מפתחות: כל בקשת מיזוג בונה את גרסת האנדרואיד ואת גרסת האייפון ובודקת שהן נבנות.

הכספת נמצאת בגיטהאב: מאגר hive-keeper ← Settings ← Secrets and variables ← Actions ← New repository secret. אפשר גם מחלון פקודות עם `gh secret set`, כמו בדוגמאות למטה. הסודות לא נראים לאף אחד, גם לא בגיטהאב.

## א. אנדרואיד (אחרי שחשבון גוגל פליי אושר)
1. יוצרים את מפתח החתימה לפי סעיף א בקובץ `STEPS-he.md` (פעם אחת), ושומרים אותו ואת הסיסמה במנהל הסיסמאות.
2. מכניסים אותו לכספת (בחלון פקודות של פאוורשל, בתיקיית הפרויקט):
   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("android\hive-keeper-upload.jks")) | gh secret set ANDROID_KEYSTORE_BASE64 -R yankuper7/hive-keeper
   ```
   ```powershell
   gh secret set ANDROID_KEYSTORE_PASSWORD -R yankuper7/hive-keeper
   ```
   הפקודה השנייה שואלת את הסיסמה. מקלידים אותה שם, ולא בשום מקום אחר.
3. העלאה ראשונה ידנית (גוגל מחייבת): בגיטהאב ← Actions ← Store release ← Run workflow. בסיום, בתחתית דף ההרצה, מורידים את `android-aab`. ב־Play Console: בדיקה פנימית ← יצירת גרסה ← מעלים את הקובץ.
4. מפתח העלאה לגוגל: ב־Google Cloud Console יוצרים "חשבון שירות" (Service account) ← Keys ← Add key ← JSON, ושומרים את הקובץ. ב־Play Console ← משתמשים והרשאות ← מזמינים את המייל של חשבון השירות עם הרשאת "שחרור גרסאות" לאפליקציה הזאת.
5. מכניסים את קובץ ה־JSON לכספת, ומוחקים אותו מהמחשב:
   ```powershell
   Get-Content -Raw "C:\path\to\service-account.json" | gh secret set PLAY_SERVICE_ACCOUNT_JSON -R yankuper7/hive-keeper
   ```

## ב. אייפון (אחרי שחשבון המפתח באפל אושר)
1. ב־App Store Connect: אפליקציה חדשה ← מזהה `com.yankuper.hivekeeper` (אם המזהה לא מופיע ברשימה, רושמים אותו קודם ב־developer.apple.com ← Identifiers).
2. ב־App Store Connect ← Users and Access ← Integrations ← App Store Connect API ← יוצרים מפתח בהרשאת Admin. מורידים את קובץ ה־p8 (אפשר להוריד אותו רק פעם אחת), ורושמים את ה־Key ID ואת ה־Issuer ID.
3. את מזהה הצוות (Team ID) מוצאים ב־developer.apple.com ← Account ← Membership.
4. מכניסים לכספת:
   ```powershell
   Get-Content -Raw "C:\path\to\AuthKey_XXXX.p8" | gh secret set ASC_API_KEY_P8 -R yankuper7/hive-keeper
   ```
   ```powershell
   gh secret set ASC_KEY_ID -R yankuper7/hive-keeper
   ```
   ```powershell
   gh secret set ASC_ISSUER_ID -R yankuper7/hive-keeper
   ```
   ```powershell
   gh secret set APPLE_TEAM_ID -R yankuper7/hive-keeper
   ```

## ג. מכאן והלאה – כל גרסה חדשה
1. בגיטהאב ← Releases ← Draft a new release ← תגית `v1.1` ← Publish. מספר הגרסה נלקח מהתגית. (או Actions ← Store release ← Run workflow.)
2. אחרי כ־15 דקות הגרסה נמצאת בבדיקה פנימית בגוגל פליי וב־TestFlight באפל. משם לוחצים בעצמך "שליחה לבדיקה" ו"פרסום". את השלב האחרון הזה משאירים ביד שלך בכוונה, כדי שאף גרסה לא תגיע לילדים בלי שראית אותה.

## מה אף פעם לא אוטומטי
פתיחת החשבונות, התשלום, אימות הזהות, 12 הבודקים ל־14 יום בגוגל, והלחיצה האחרונה על "פרסום".
