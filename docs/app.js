try{window.__logs=JSON.parse(localStorage.getItem("cr_logs")||"[]")}catch(e){window.__logs=[]}(function(){const push=(l,a)=>{try{window.__logs.push(new Date().toISOString().slice(11,19)+" "+l+" "+a.map(x=>x&&x.stack?x.stack:typeof x==="object"?JSON.stringify(x):String(x)).join(" ").slice(0,300));if(window.__logs.length>150)window.__logs.shift();localStorage.setItem("cr_logs",JSON.stringify(window.__logs))}catch(e){}};["log","warn","error"].forEach(k=>{const o=console[k];console[k]=function(...a){push(k,a);o.apply(console,a)}});addEventListener("error",e=>push("onerror",[e.message,e.filename+":"+e.lineno]));addEventListener("unhandledrejection",e=>push("rejection",[e.reason]))})();
import {initializeApp} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {getAuth,onAuthStateChanged,createUserWithEmailAndPassword,signInWithEmailAndPassword,signOut,deleteUser,updatePassword,reauthenticateWithCredential,EmailAuthProvider} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {NAMES,slug,dayNum,fromNum,dowOf,baseAssignee,kind,RATING,tallyRatings} from "./rota.js?v=10";
import {initializeFirestore,persistentLocalCache,persistentMultipleTabManager,query,where,collection,doc,getDoc,onSnapshot,setDoc,addDoc,updateDoc,writeBatch,arrayUnion,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const cfg={apiKey:"AIzaSyDrCjDE0P4Q0jsYTr91vk9B1sjpMX9iyJ4",authDomain:"clean-rota-adira.firebaseapp.com",projectId:"clean-rota-adira",storageBucket:"clean-rota-adira.firebasestorage.app",messagingSenderId:"41349612599",appId:"1:41349612599:web:f850466111ce0463a2abb2"};
const app=initializeApp(cfg),auth=getAuth(app),db=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()}),experimentalForceLongPolling:true});

const HE={"Sign in": "התחברות", "First time": "פעם ראשונה", "Choose your name": "בחרו את השם שלכם", "Create a username": "בחירת שם משתמש", "Create a password (8+ characters)": "בחירת סיסמה (8 תווים לפחות)", "Repeat password": "הקלידו שוב את הסיסמה", "Username": "שם משתמש", "Password": "סיסמה", "Create my login": "יצירת משתמש", "Who are you?": "מי אתם?", "Every name already has a login. Use Sign in.": "לכל השמות כבר יש משתמש. עברו להתחברות.", "Nobody has a login yet. Tap First time.": "עדיין אין אף משתמש. לחצו על ״פעם ראשונה״.", "Cancel": "ביטול", "Choose your name.": "יש לבחור שם.", "Username: 3 to 20 letters, numbers, dot, dash or underscore.": "שם משתמש: 3 עד 20 אותיות באנגלית, ספרות, נקודה, מקף או קו תחתון.", "That username is taken. Pick another.": "שם המשתמש הזה תפוס. בחרו אחר.", "Password must be at least 8 characters.": "הסיסמה חייבת להכיל 8 תווים לפחות.", "Passwords do not match.": "הסיסמאות לא תואמות.", "That name or username was just taken. Pick another or sign in.": "השם או שם המשתמש נתפסו הרגע. בחרו אחר או התחברו.", "This name already has a login. Use Sign in.": "לשם הזה כבר יש משתמש. עברו להתחברות.", "Could not create the login: {0}": "לא הצלחנו ליצור את המשתמש: {0}", "Enter your username.": "יש להזין שם משתמש.", "Enter your password.": "יש להזין סיסמה.", "Wrong username or password.": "שם משתמש או סיסמה שגויים.", "Could not sign in: {0}": "ההתחברות נכשלה: {0}", "Welcome, {0}": "היי, {0}", "Choose your username": "בחירת שם משתמש", "From now on you sign in with this username and your password. 3 to 20 letters or numbers.": "מעכשיו מתחברים עם שם המשתמש הזה והסיסמה. 3 עד 20 אותיות או ספרות.", "Save username": "שמירת שם משתמש", "Not now": "לא עכשיו", "Could not save that username (taken, or not allowed yet). Pick another or tap Not now.": "לא ניתן לשמור את שם המשתמש (תפוס או שעדיין לא מורשה). בחרו אחר או לחצו על ״לא עכשיו״.", "Could not save: {0}": "השמירה נכשלה: {0}", "When should we remind you?": "מתי להזכיר לכם?", "If your clean day is not done yet, we send a reminder at each time you pick. Pick one or more.": "אם יום הניקיון שלכם עוד לא בוצע, נשלח תזכורת בכל שעה שתבחרו. אפשר לבחור כמה שעות.", "Continue": "המשך", "You also get a 9:30 morning message on your clean day. You can change this later in Settings.": "ביום הניקיון שלכם תקבלו גם הודעה בשעה 9:30 בבוקר. אפשר לשנות את זה בהמשך בהגדרות.", "Last step": "שלב אחרון", "Notifications": "התראות", "Needed for the 9:30 message, reminders and swaps.": "נחוצות להודעת 9:30, לתזכורות ולהחלפות.", "Notifications are on": "ההתראות פועלות", "Turn on notifications": "הפעלת התראות", "Finish": "סיום", "Could not open the phone's battery dialog. You can allow background running later in the phone's app settings.": "לא הצלחנו לפתוח את חלון הסוללה. אפשר לאשר הרצה ברקע מאוחר יותר בהגדרות האפליקציה בטלפון.", "Allow permissions": "אישור הרשאות", "Your phone will ask for each one. Tap Allow every time.": "הטלפון ישאל על כל אחת. לחצו ״אפשר״ בכל פעם.", "Run in background": "הרצה ברקע", "The 9:30 message, reminders and swaps.": "הודעת 9:30, תזכורות והחלפות.", "So reminders arrive on time.": "כדי שהתזכורות יגיעו בזמן.", "App updates": "עדכוני אפליקציה", "Lets Clean Rota install its own updates.": "מאפשר ל־Clean Rota להתקין עדכונים בעצמה.", "Allowed": "מאושר", "Not allowed yet": "עוד לא אושר", "Checking...": "בודק...", "Allowed, continue": "הכול מאושר, להמשיך", "Allow": "לאשר", "Continue without allowing": "להמשיך בלי לאשר", "Home": "בית", "Calendar": "לוח שנה", "Swaps": "החלפות", "Settings": "הגדרות", "Today, {0}": "היום, {0}", "Shabbat": "שבת", "No cleaning today. Everyone cleans after Shabbat ends.": "היום אין ניקיון. אחרי צאת השבת כולם מנקים.", "On duty today": "תורן היום", "Everyone": "כולם", "swapped from {0}": "הוחלף מ־{0}", "That's you.": "זה התור שלך.", "Congratulations, and thank you!": "כל הכבוד, ותודה!", "Done": "בוצע", "{0} cleaned today": "{0} ניקה היום", "Not done yet": "עוד לא בוצע", "Scheduled: {0}": "לפי הלוח: {0}", "Undo": "ביטול", "Slide to say you cleaned": "החליקו כדי לדווח שניקיתם", "Slide to mark done": "החליקו לסימון כבוצע", "Can't today? Ask for a swap": "לא מסתדר היום? בקשו החלפה", "This week": "השבוע", "Previous": "הקודם", "Next": "הבא", "You": "אני", "All": "כולם", "by {0}": "ע״י {0}", "done": "בוצע", "Green": "ירוק", "Red": "אדום", "not done": "לא בוצע", "swapped": "הוחלף", "Friday: everyone cleans. Motzaei Shabbat: everyone cleans.": "ביום שישי כולם מנקים. במוצאי שבת כולם מנקים.", "Your clean days": "ימי הניקיון שלכם", "You have no clean days in the next 30 days, so there is nothing to swap.": "אין לכם ימי ניקיון ב־30 הימים הקרובים, אז אין מה להחליף.", "Ask for a swap on a day you can't do. Someone else takes it and you take one of theirs.": "יום מסוים לא מסתדר? בקשו החלפה. מישהו אחר ייקח אותו ואתם תיקחו אחד משלו.", "Message (optional)": "הודעה (לא חובה)", "Requested": "נשלחה בקשה", "Ask for a swap": "בקשת החלפה", "Submit": "שליחה", "Cleaned by {0}": "{0} ניקה", "No ratings yet": "עדיין אין דירוגים", "Not done": "לא בוצע", "How was {0}'s cleaning?": "איך היה הניקיון של {0}?", "Good job": "עבודה טובה", "Not a good job": "לא עבודה טובה", "Ratings: {0} good, {1} not good": "דירוגים: {0} טוב, {1} לא טוב", "Thanks, your vote is saved. Tap the other button to change it.": "תודה, ההצבעה נשמרה. אפשר ללחוץ על הכפתור השני כדי לשנות.", "Could not save your vote: {0}": "לא הצלחנו לשמור את ההצבעה: {0}", "Open requests from others": "בקשות פתוחות מאחרים", "No open swap requests from others.": "אין בקשות החלפה פתוחות מאחרים.", "{0} can't clean on {1}": "{0} לא יכול לנקות ב{1}", "I'll take it": "אני על זה", "Recent swaps": "החלפות אחרונות", "{0} took {1} from {2}": "{0} לקח את {1} מ־{2}", "Requested. The others can see it and get a notification.": "הבקשה נשלחה. האחרים יראו אותה ויקבלו התראה.", "Could not post: {0}": "לא הצלחנו לשלוח: {0}", "ACCOUNT": "חשבון", "PREFERENCES": "העדפות", "APP": "אפליקציה", "Change password": "שינוי סיסמה", "On": "פועל", "Off": "כבוי", "Language": "שפה", "Automatic (phone language)": "אוטומטי (שפת הטלפון)", "Version & updates": "גרסה ועדכונים", "Build {0}": "גרסה {0}", "Test notification": "התראת ניסיון", "Sign out": "התנתקות", "Use at least 8 characters for your new password.": "הסיסמה החדשה צריכה להכיל 8 תווים לפחות.", "Current password": "סיסמה נוכחית", "New password": "סיסמה חדשה", "New password again": "סיסמה חדשה שוב", "Save new password": "שמירת הסיסמה החדשה", "If your clean day is not done, remind you at:": "אם הניקיון שלכם לא בוצע, תזכורת בשעות:", "Changes save automatically. You also get a 9:30 morning message on your clean day. No notifications from Friday candle lighting until Shabbat ends.": "שינויים נשמרים אוטומטית. ביום הניקיון שלכם תקבלו גם הודעה ב־9:30 בבוקר. לא נשלחות התראות מהדלקת נרות בערב שבת ועד צאת השבת.", "Installed: build {0}": "מותקנת גרסה {0}", "Version info appears in the Android app.": "פרטי הגרסה מופיעים באפליקציית האנדרואיד.", "Check for updates": "בדיקת עדכונים", "CONNECTION": "חיבור", "Start-up": "הפעלה", "no data yet": "אין נתונים עדיין", "Connection check": "בדיקת חיבור", "Shows a notification made by this phone after 1 minute. Put the app in the background after tapping.": "מציג התראה שהטלפון יוצר בעצמו כעבור דקה. אחרי הלחיצה עברו למסך הבית של הטלפון.", "Notifications are blocked for this app in phone settings.": "ההתראות חסומות לאפליקציה בהגדרות הטלפון.", "Test: notification shown by this phone itself.": "בדיקה: התראה שהוצגה מהטלפון עצמו.", "Scheduled for {0}. Press Home now and wait.": "מתוזמן ל־{0}. לחצו עכשיו על כפתור הבית וחכו.", "Could not schedule: {0}": "התזמון נכשל: {0}", "Enter your current password.": "יש להזין את הסיסמה הנוכחית.", "New password must be at least 8 characters.": "הסיסמה החדשה חייבת להכיל 8 תווים לפחות.", "The new passwords do not match.": "הסיסמאות החדשות לא תואמות.", "The new password is the same as the current one.": "הסיסמה החדשה זהה לנוכחית.", "Saving...": "שומר...", "Password changed. Use the new one next time you sign in.": "הסיסמה שונתה. בהתחברות הבאה השתמשו בחדשה.", "Current password is wrong.": "הסיסמה הנוכחית שגויה.", "Too many tries. Wait a few minutes.": "יותר מדי ניסיונות. נסו שוב בעוד כמה דקות.", "Could not change it: {0}": "לא הצלחנו לשנות: {0}", "Keep at least one time.": "יש להשאיר לפחות שעה אחת.", "Select all": "בחירת הכול", "Notifications are blocked. Allow them in the phone's app settings.": "ההתראות חסומות. אפשר לאשר אותן בהגדרות האפליקציה בטלפון.", "This browser can't do notifications. On iPhone: Share > Add to Home Screen, then open the app from the home screen.": "הדפדפן הזה לא תומך בהתראות. באייפון: שיתוף > הוספה למסך הבית, ואז פותחים את האפליקציה משם.", "Notifications are blocked in this browser.": "ההתראות חסומות בדפדפן הזה.", "Could not turn on notifications: {0}": "לא הצלחנו להפעיל התראות: {0}", "Push setup failed: {0}": "הגדרת ההתראות נכשלה: {0}", "Downloading {0}%": "מוריד {0}%", "Starting download...": "מתחיל להוריד...", "Allow installs from Clean Rota in the screen that opened, come back, then tap Install.": "אשרו התקנות מ־Clean Rota במסך שנפתח, חזרו לכאן ולחצו ״התקנה״.", "Install": "התקנה", "Retry": "נסו שוב", "The update downloads here, then Android asks you to confirm the install.": "העדכון יורד כאן, ואז אנדרואיד יבקש אישור להתקנה.", "Update the app": "עדכון האפליקציה", "Downloading update": "מוריד עדכון", "Update available": "יש עדכון", "Back to today": "חזרה להיום", "What's new": "מה חדש", "Download finished. Opening the installer...": "ההורדה הסתיימה. פותח את ההתקנה...", "Still starting. This can take a moment on a slow connection.": "עדיין מתחיל. בחיבור איטי זה יכול לקחת רגע.", "This app version cannot download updates by itself.": "הגרסה הזו לא יכולה להוריד עדכונים בעצמה.", "Android needs your OK to install from this app. Allow it, come back and tap Install.": "אנדרואיד צריך את אישורכם להתקנה מהאפליקציה. אשרו, חזרו ולחצו ״התקנה״.", "Installer opened. Tap Install in it. Nothing opened? Tap Update the app again.": "מסך ההתקנה נפתח. לחצו שם על ״התקנה״. לא נפתח כלום? לחצו שוב על ״עדכון האפליקציה״.", "Could not open the installer. Tap Retry.": "לא הצלחנו לפתוח את ההתקנה. לחצו ״נסו שוב״.", "The download did not finish. Check your connection and tap Retry.": "ההורדה לא הסתיימה. בדקו את החיבור ולחצו ״נסו שוב״.", "This is the web version. It updates by itself.": "זו גרסת הרשת. היא מתעדכנת מעצמה.", "Build {0} is available. You have build {1}.": "יש גרסה {0}. אצלכם מותקנת גרסה {1}.", "You have the latest version (build {0}).": "יש לכם את הגרסה האחרונה (גרסה {0}).", "Could not check: {0}": "הבדיקה נכשלה: {0}", "no connection to the update server. Tap Check for updates again": "אין חיבור לשרת העדכונים. לחצו שוב על ״בדיקת עדכונים״", "Marked done.": "סומן כבוצע.", "Show password": "הצגת סיסמה", "Hide password": "הסתרת סיסמה", "Sign in first.": "יש להתחבר קודם.", "Only {0} can mark today done.": "רק {0} יכול לסמן את היום כבוצע.", "That day is already past or done.": "היום הזה כבר עבר או בוצע.", "You have no upcoming day within 30 days to swap with.": "אין לכם יום קרוב ב־30 הימים הקרובים להחלפה.", "Testing...": "בודק...", "Signed in as {0}": "מחוברים בתור {0}","Feedback":"משוב","Found a bug or have an idea? Tell us.":"מצאתם באג או יש לכם רעיון? כתבו לנו.","Bug":"באג","Feature request":"בקשת תכונה","Describe it here":"תארו כאן","Send":"שליחה","Write something first.":"כתבו משהו קודם.","Sent. Thank you!":"נשלח. תודה!","Could not send. Try again.":"השליחה נכשלה. נסו שוב.","preview, not saved":"תצוגה מקדימה, לא נשמר","in {0} h {1} min":"בעוד {0} ש׳ ו-{1} דק׳","in {0} min":"בעוד {0} דק׳","Marking opens at {0}.":"אפשר לסמן החל מ-{0}.","Cleaning duty starts at {0}":"תורנות הניקיון מתחילה ב-{0}","Your turn today. You can mark it done from {0}.":"התור שלך היום. אפשר לסמן שבוצע החל מ-{0}.","Everyone cleans today. Marking opens at {0}.":"כולם מנקים היום. אפשר לסמן החל מ-{0}.","Waiting for {0}. Marking opens at {1}.":"מחכים ל-{0}. אפשר לסמן החל מ-{1}.","Tomorrow":"מחר","Appearance":"מראה","Automatic":"אוטומטי","Automatic (phone setting)":"אוטומטי (לפי הטלפון)","Light":"בהיר","Dark":"כהה","Feedback inbox":"תיבת משוב","Your messages":"ההודעות שלכם","Reply":"תשובה","Mark unread":"סמן כלא נקרא","Team":"הצוות","Write a reply":"כתבו תשובה","Move back to inbox":"החזרה לתיבה","No new feedback.":"אין משוב חדש.","No previous feedback.":"אין משוב קודם.","Previous feedback":"משוב קודם","Screenshot":"צילום מסך","Thank you, we received your message. A reply will follow shortly.":"תודה, קיבלנו את ההודעה שלכם. תשובה תגיע בקרוב.","Seen by the team":"נקרא על ידי הצוות","Not seen yet":"עדיין לא נקרא","App logs":"יומני אפליקציה","Remove screenshot":"הסרת צילום מסך","Add screenshot (optional)":"הוספת צילום מסך (לא חובה)","Attach app logs (optional)":"צירוף יומני אפליקציה (לא חובה)","That image is too large.":"התמונה גדולה מדי.","Could not read that image.":"לא הצלחנו לקרוא את התמונה.","Thank you for your feedback! We received it and passed it to the team. A reply will follow shortly.":"תודה על המשוב! קיבלנו אותו והעברנו אותו לצוות. תשובה תגיע בקרוב.","Your reply":"התשובה שלך","Team reply":"תשובת הצוות","Write a reply":"כתבו תשובה","Send reply":"שליחת תשובה","Mark seen":"סמן כנקרא","Mark unseen":"סמן כלא נקרא","{0} new":"{0} חדשים","No reply yet":"עדיין אין תשובה","No feedback yet.":"עדיין אין משוב.","Invite code":"קוד הזמנה","You need an invite code for that name. Ask Shloime.":"צריך קוד הזמנה לשם הזה. בקשו אותו משלוים.","Wrong invite code for that name, or that name or username was just taken.":"קוד ההזמנה שגוי, או שהשם או שם המשתמש נתפסו הרגע.","Version history":"היסטוריית גרסאות","Write your message":"כתבו הודעה","No feedback yet.":"אין משוב עדיין.","Report a bug":"דיווח על באג","Suggest a feature":"הצעת תכונה","What happened?":"מה קרה?","Describe what you expected and what happened instead.":"תארו מה ציפיתם שיקרה ומה קרה בפועל.","What would you like?":"מה תרצו?","Describe the feature you'd like to see.":"תארו את התכונה שתרצו לראות.","Where did it happen?":"איפה זה קרה?","Today / clean day":"היום / יום הניקיון","Calendar / rota":"לוח שנה / סידור תורנויות","Something else":"משהו אחר","How serious is it?":"כמה זה חמור?","Minor inconvenience":"מטרד קטן","Something isn't working properly":"משהו לא עובד כמו שצריך","I can't use an important part of the app":"אי אפשר להשתמש בחלק חשוב מהאפליקציה","Why would it help?":"למה זה יעזור?","What problem would this solve for your household?":"איזו בעיה זה יפתור בבית?","Send diagnostic information?":"לשלוח מידע אבחון?","The log can contain: app version, Android version, device model, recent app activity and errors, timestamps and network state.":"היומן יכול להכיל: גרסת אפליקציה, גרסת אנדרואיד, דגם מכשיר, פעילות ושגיאות אחרונות באפליקציה, זמנים ומצב רשת.","It will not contain: housemates' names or emails, chore texts or messages, passwords or login tokens, location or device identifiers.":"הוא לא יכיל: שמות או אימיילים של שותפים, תיאורי מטלות או הודעות, סיסמאות או טוקנים, מיקום או מזהי מכשיר.","Kept up to 30 days, then deleted. Sending it is optional - you can report the bug without it.":"נשמר עד 30 יום ואז נמחק. השליחה אופציונלית - אפשר לדווח גם בלי זה.","Diagnostic log":"יומן אבחון","Attach log and continue":"צירוף היומן והמשך","Continue without log":"המשך בלי יומן","Review your report":"בדקו את הדיווח","Send bug report":"שליחת דיווח הבאג","Send feature suggestion":"שליחת הצעת התכונה","Back":"חזרה","Next":"הבא","Bug report":"דיווח באג","Feature suggestion":"הצעת תכונה","Received":"התקבל","In progress":"בטיפול","Waiting for information":"ממתין למידע","Planned":"מתוכנן","Fixed":"תוקן","Declined":"נדחה","Closed":"נסגר","Diagnostic log attached":"יומן אבחון מצורף","No log attached":"בלי יומן","Submitted":"נשלח","Report status":"סטטוס הדיווח","Hi! If something isn't working or you have an idea, message us here.":"היי! אם משהו לא עובד או יש לכם רעיון, כתבו לנו כאן.","Sending...":"שולח...","Not sent. Tap to retry.":"לא נשלח. הקישו לניסיון חוזר."};
const CHANGELOG=[
 {b:64,en:"The feedback chat now holds a real conversation: it asks follow-up questions until it understands your report, confirms it with you, and only then passes it to the team.",he:"צ׳אט המשוב מנהל עכשיו שיחה אמיתית: הוא שואל שאלות הבהרה עד שהוא מבין את הדיווח שלך, מאמת איתך, ורק אז מעביר לצוות."},
 {b:63,en:"Feedback chat rebuilt: guided bug and feature reports with a review card, report numbers and status updates, sanitized diagnostic logs with your OK, a sticky back button, back button navigates inside the app, swipe away banners.",he:"צ׳אט המשוב נבנה מחדש: דיווחי תקלות והצעות מודרכים עם כרטיס סקירה, מספרי דיווח ועדכוני סטטוס, יומן אבחון מטוהר באישורך, כפתור חזרה קבוע, כפתור החזרה מנווט בתוך האפליקציה, החלקה לסגירת באנרים."},
 {b:62,en:"Feedback chats were cleared for a fresh start. The chat now behaves like a normal chat app: your messages always land on your side, in the same text size as the writing field, and the seen line no longer hides under the bar. The three-lines menu keeps just Bug and Feature request, and the app log attaches by itself.",he:"צ׳אטי המשוב נוקו להתחלה חדשה. הצ׳אט מתנהג עכשיו כמו צ׳אט רגיל: ההודעות שלכם תמיד בצד שלכם, בגודל הטקסט של שדה הכתיבה, ושורת ״נקרא״ כבר לא מסתתרת מתחת לשורה. בתפריט שלושת הקווים נשארו רק באג ובקשת תכונה, ויומן האפליקציה מצורף מעצמו."},
 {b:61,en:"The chat is now the whole feedback channel: type and send, no separate form. Bug or feature choice and app logs live in the three-lines menu, and logs attach automatically. Chats open at the latest message for everyone, the bar is there instantly, with a fresh look in the app colors.",he:"הצ׳אט הוא עכשיו כל ערוץ המשוב: כותבים ושולחים, בלי טופס נפרד. הבחירה בין באג לבקשת תכונה ויומני האפליקציה בתפריט שלושת הקווים, והיומנים מצורפים אוטומטית. הצ׳אט נפתח על ההודעה האחרונה אצל כולם, השורה מופיעה מיד, עם מראה חדש בצבעי האפליקציה."},
 {b:60,en:"The chat compose bar is pinned at the bottom while you scroll, with the paperclip for screenshots right in it. The emoji button is out, the yellow outline is gone, the three-lines menu with Mark unread is there for everyone, and app logs attach to bug and feature reports automatically.",he:"שורת הכתיבה בצ׳אט קבועה למטה גם בגלילה, עם מהדק לצילומי מסך בתוכה. כפתור האימוג׳י הוסר, המסגרת הצהובה הוסרה, תפריט שלושת הקווים עם ״סמן כלא נקרא״ זמין לכולם, ויומני האפליקציה מצורפים אוטומטית לדיווחי באגים ובקשות."},
 {b:58,en:"Offline opens fixed for real, WhatsApp-style feedback chat, keyboard hides the bottom bar, the clean day now runs 8:00 to 8:00, voting stays open until the next person finishes, version history.",he:"פתיחה בלי אינטרנט תוקנה סוף סוף, צ׳אט משוב בסגנון וואטסאפ, המקלדת מסתירה את השורה התחתונה, יום הניקיון מ-8:00 עד 8:00, ההצבעה נפתחת עד שהבא בתור מסיים, היסטוריית גרסאות."},
 {b:57,en:"Opening offline no longer shows sign-in or setup screens. Feedback is one chat per person with bubbles, your side on the right.",he:"פתיחה בלי אינטרנט כבר לא מציגה מסכי התחברות או הגדרה. המשוב הוא צ׳אט אחד לכל אדם, עם בועות, הצד שלך מימין."},
 {b:56,en:"Feedback inbox becomes one chat per user with an unread badge per user.",he:"תיבת המשוב הופכת לצ׳אט אחד לכל משתמש עם סמל לא-נקרא לכל אדם."},
 {b:54,en:"Screenshot attach fixes, feedback list with unread badges, push messages open the right chat, faster opens from the on-device cache.",he:"תיקוני צירוף צילום מסך, רשימת משוב עם סמלי לא-נקרא, הודעות דחיפה פותחות את הצ׳אט הנכון, פתיחה מהירה יותר מהזיכרון המקומי."}];
const DOWS={en:["Sun","Mon","Tue","Wed","Thu","Fri","Sat"],he:["א׳","ב׳","ג׳","ד׳","ה׳","ו׳","ש׳"]};
const MONTHSS={en:["January","February","March","April","May","June","July","August","September","October","November","December"],he:["ינואר","פברואר","מרץ","אפריל","מאי","יוני","יולי","אוגוסט","ספטמבר","אוקטובר","נובמבר","דצמבר"]};
// To add a language: add its strings to STR, its weekday and month names above, and a LANGS entry.
const STR={he:HE};
const LANGS={en:{name:"English",rtl:false},he:{name:"עברית",rtl:true}};
let lang="en",DOW=DOWS.en,MONTHS=MONTHSS.en;
const detectLang=()=>{const l=((navigator.languages&&navigator.languages[0])||navigator.language||"").toLowerCase().slice(0,2);return l==="iw"?"he":(LANGS[l]?l:"en")};
const langPref=()=>localStorage.getItem("lang");
function setLang(){
  const p=langPref();
  lang=LANGS[p]?p:detectLang();
  DOW=DOWS[lang];MONTHS=MONTHSS[lang];
  document.documentElement.lang=lang;document.documentElement.dir=LANGS[lang].rtl?"rtl":"ltr";
}
const tx=(k,...a)=>{const s=(STR[lang]&&STR[lang][k])||k;return s.replace(/\{(\d)\}/g,(_,i)=>a[i]===undefined?"":a[i])};
const rtl=()=>LANGS[lang].rtl;
const bidi=s=>rtl()&&s?"\u2068"+s+"\u2069":s;
setLang();

const todayStr=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Jerusalem"}).format(new Date());
const rotaDay=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Jerusalem"}).format(new Date(Date.now()-8*3600*1000));
const fmt=s=>{const d=dowOf(s),[y,m,dd]=s.split("-").map(Number);return lang==="he"?`יום ${DOW[d]}, ${dd} ב${MONTHS[m-1]}`:`${DOW[d]} ${MONTHS[m-1].slice(0,3)} ${dd}`};

const SPLASH=`<div class="splash"><img src="icon.svg?v=7" width="88" height="88" alt=""><div class="sk w60"></div><div class="sk"></div><div class="sk"></div></div>`;
let selHours=[],asking={},dragging=false,dirty=false,swapPick="",calSel="",swapOpen="",swapMsg="",note="",peopleLoaded=false,days={},swaps=[],people={},profiles={},fbList=[],fbMsgs=[],me="",user=null,authReady=false,tab="today",viewMonth=null,err="",authMode="signin",busy=false,pickedName="",usernames={},usernamesLoaded=false;
const hasInst=()=>!!(isAndroid&&nat()&&nat().installStatus);
let devSt={notif:"?",batt:"?",inst:"?"},devBusy=false;
async function devRefresh(){
  const B=nat(),P=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.PushNotifications;
  try{if(P)devSt.notif=(await P.checkPermissions()).receive==="granted"?"ok":"no"}catch(_){}
  try{if(B&&B.status)devSt.batt=(await B.status()).unrestricted?"ok":"no"}catch(_){}
  try{if(B&&B.installStatus)devSt.inst=(await B.installStatus()).allowed?"ok":"no"}catch(_){}
  if(document.getElementById("devst"))render();
}
async function devRun(){
  if(devBusy)return;devBusy=true;
  const B=nat(),P=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.PushNotifications;
  try{if(P&&devSt.notif!=="ok")await P.requestPermissions()}catch(_){}
  await devRefresh();
  try{if(B&&B.request&&devSt.batt!=="ok")await B.request()}catch(_){}
  await devRefresh();
  try{if(B&&B.installSettings&&devSt.inst!=="ok")await B.installSettings()}catch(_){}
  devBusy=false;devRefresh();
}
const DEVKEY="devperm_v1";
const emailFor=n=>slug(n)+"@cleanrota.app";
const nameFromEmail=e=>NAMES.find(n=>slug(n)===(e||"").split("@")[0])||"";

function assignee(s){const o=days[s]&&days[s].assignee;return o||baseAssignee(s)}
const MARK_FROM=13,BLINK_HOUR=16;const esc0=x=>String(x).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));const isLate=()=>new Date().getHours()>=BLINK_HOUR;const markOpen=()=>new Date(Date.now()-8*3600*1000).getHours()>=MARK_FROM-8;
const untilOpen=()=>{const n=new Date(Date.now()-8*3600*1000),m=(MARK_FROM-8-n.getHours())*60-n.getMinutes();const h=Math.floor(m/60),mm=m%60;return h>0?tx("in {0} h {1} min",h,mm):tx("in {0} min",mm)};
const isDone=s=>!!(days[s]&&days[s].done);

function toast(s){
  const old=document.getElementById("toast");if(old)old.remove();
  const d=document.createElement("div");d.id="toast";
  d.style.cssText="position:fixed;left:14px;right:14px;bottom:92px;z-index:50;background:#0f766e;color:#fff;border-radius:16px;padding:10px 14px;display:flex;align-items:center;justify-content:space-between;gap:10px;box-shadow:0 8px 24px rgba(0,0,0,.2)";
  d.innerHTML='<span>'+tx("Marked done.")+'</span><button style="width:auto;margin:0;min-height:40px;padding:6px 16px;background:#fff;color:#0f766e;border:0">'+tx("Undo")+'</button>';
  d.querySelector("button").onclick=()=>{d.remove();undo(s)};
  document.body.appendChild(d);setTimeout(()=>{d.style.transition="opacity .25s";d.style.opacity="0"},2750);setTimeout(()=>d.remove(),3000);
}
async function markDone(s){
  if(!me){err=tx("Sign in first.");render();return}
  if(s===rotaDay()&&!markOpen()){err=tx("Cleaning duty starts at {0}",fmtH(MARK_FROM));render();return}
  if(kind(s)==="single"&&assignee(s)!==me){err=tx("Only {0} can mark today done.",assignee(s));render();return}
  await setDoc(doc(db,"days",s),{done:true,doneBy:me,doneAt:Date.now()},{merge:true});
}
async function voteRating(s,v){
  const d=days[s];if(!me||!d||!d.done||!d.doneBy||d.doneBy===me||kind(s)!=="single")return;
  if(v!==1&&v!==-1)return;
  await setDoc(doc(db,"days",s),{ratings:{[slug(me)]:{v,t:d.doneAt||0}}},{merge:true});
}
async function undo(s){if(kind(s)==="single"&&assignee(s)!==me&&!(days[s]&&days[s].doneBy===me))return;await setDoc(doc(db,"days",s),{done:false,doneBy:null,doneAt:null},{merge:true})}
const openFor=s=>swaps.find(w=>w.status==="open"&&w.from===me&&w.date===s);
async function requestSwap(s,msg){
  if(openFor(s)||asking[s])return;
  asking[s]=1;
  try{await setDoc(doc(db,"swaps",slug(me)+"_"+s),{date:s,from:me,msg:(msg||"").slice(0,200),status:"open",createdAt:Date.now()})}
  finally{delete asking[s]}
}
async function acceptSwap(sw){
  const t=rotaDay();let mine=null;
  if(sw.date<t||isDone(sw.date)){err=tx("That day is already past or done.");render();return}
  for(let i=1;i<=30;i++){const s=fromNum(dayNum(sw.date)+i);if(kind(s)==="single"&&assignee(s)===me&&!isDone(s)){mine=s;break}}
  if(!mine){err=tx("You have no upcoming day within 30 days to swap with.");render();return}
  const b=writeBatch(db);
  b.set(doc(db,"days",sw.date),{assignee:me,swappedFrom:sw.from},{merge:true});
  b.set(doc(db,"days",mine),{assignee:sw.from,swappedFrom:me},{merge:true});
  b.update(doc(db,"swaps",sw.id),{status:"accepted",acceptedBy:me,swappedWith:mine});
  await b.commit();
}
async function cancelSwap(sw){await setDoc(doc(db,"swaps",sw.id),{status:"cancelled"},{merge:true})}


const VAPID="BFYb2nIGmmf4EDvIcDRpFN-TV0Rg8vh3J7APfOxruRKVZlKL1vNICJH6Ylq4jUkNrfwgVFF3J9GV_Bw1OPxYnpk";
let pushState=localStorage.getItem("pushOn")==="1"?"on":"off";
const b64=u=>{const p="=".repeat((4-u.length%4)%4),r=(u+p).replace(/-/g,"+").replace(/_/g,"/"),x=atob(r);return Uint8Array.from([...x].map(c=>c.charCodeAt(0)))};
async function saveDevice(field,val){if(localStorage.getItem("pushOn")==="0")return;await setDoc(doc(db,"people",slug(me)),{[field]:arrayUnion(val)},{merge:true})}
const APK_BASE="https://github.com/littlerocketapps/housemates-rota/releases/download/";let APK_URL=APK_BASE+"latest/CleanRota.apk";
const T0=performance.now(),TM={};const tmark=(k,extra)=>{if(TM[k]===undefined)TM[k]=(((performance.now()-T0)/1000).toFixed(1))+" s"+(extra||"")};
const themePref=()=>localStorage.getItem("theme")||"auto";
function applyTheme(){try{const t=themePref(),d=t==="dark"||(t==="auto"&&matchMedia("(prefers-color-scheme: dark)").matches),r=document.documentElement;
  if(d)r.setAttribute("data-dark","");else r.removeAttribute("data-dark");
  const c=document.querySelector("meta[name=color-scheme]");if(c)c.content=d?"dark":"light";const m=document.querySelector("meta[name=theme-color]");if(m)m.content=d?"#0c1917":"#0d9488"}catch(_){}}
try{matchMedia("(prefers-color-scheme: dark)").addEventListener("change",()=>{if(themePref()==="auto")applyTheme()})}catch(_){}
let daysLoaded=false,daysNet=false,demoVote=0;let fbKind="bug",fbText="",fbMsg="",fbBusy=false,fbShot="",fbLogs=true,fbResume=false,picking=false;try{const d=JSON.parse(localStorage.getItem("cr_fbdraft")||"null");if(d){fbKind=d.k||"bug";fbText=d.t||"";fbLogs=d.l===undefined?true:!!d.l;fbShot=localStorage.getItem("cr_fbshot")||"";if(d.p){fbResume=true;console.warn("app restarted while picking a screenshot; draft restored, shot: "+(fbShot?"yes":"no"))}}}catch(e){}
const saveDraft=(p)=>{try{localStorage.setItem("cr_fbdraft",JSON.stringify({k:fbKind,t:fbText,l:fbLogs,p:!!p}))}catch(e){}};
const saveShot=()=>{try{if(fbShot)localStorage.setItem("cr_fbshot",fbShot);else localStorage.removeItem("cr_fbshot")}catch(e){console.warn("fb: shot draft save failed",String(e&&e.message||e))}};let settingsPage="",pwOpen=false,pwMsg="";let updateAvail=false,updState="idle",updPct=0,updHooked=false,updMsg="",updSlow=false,curBuild=0,chkMsg="",updNotes="";
const nat=()=>window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.Battery;
const updateCard=()=>{
  if(!updateAvail)return "";
  const dlLine=updSlow||/^Download finished|^ההורדה הסתיימה/.test(updMsg)?updMsg:(updPct>0?tx("Downloading {0}%",updPct):tx("Starting download..."));
  const b=updState==="dl"?`<div class="bar"><div style="width:${updPct}%"></div></div><div class="sub" id="updmsg">${dlLine}</div>`
    :updState==="perm"?`<div class="sub">${tx("Allow installs from Clean Rota in the screen that opened, come back, then tap Install.")}</div><button class="pri" id="upd">${tx("Install")}</button>`
    :updState==="err"?`<button class="pri" id="upd">${tx("Retry")}</button>`
    :`<div class="sub">${tx("The update downloads here, then Android asks you to confirm the install.")}</div><button class="pri" id="upd">${tx("Update the app")}</button>`;
  const st=updMsg&&updState!=="dl"?`<div class="sub" id="updmsg">${updMsg}</div>`:"";
  return `<div class="card okbox" data-swipe="${updState==="dl"?"":"upd"}"><b>${updState==="dl"?tx("Downloading update"):tx("Update available")}</b>${updNotes&&updState!=="dl"?`<div class="sub" id="updnotes"><b>${tx("What's new")}:</b> ${String(updNotes).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))}</div>`:""}${b}${st}</div>`;
};
let dlDone=false,instRetried=false;
async function doUpdate(){
  const B=nat();
  if(!B||!B.download){updState="nodl";updMsg=tx("This app version cannot download updates by itself.");render();return}
  try{
    if(updState!=="perm"){
      if(!updHooked){updHooked=true;B.addListener("progress",e=>{updPct=e.pct;render()})}
      updState="dl";updPct=0;updSlow=false;updMsg=tx("Starting download...");render();
      setTimeout(()=>{if(updState==="dl"&&updPct===0){updSlow=true;updMsg=tx("Still starting. This can take a moment on a slow connection.");render()}},20000);
      let dlOk=dlDone,why="";
      for(let i=0;i<3&&!dlOk;i++){
        try{await B.download({url:APK_URL});dlOk=true}catch(e){why=(e&&e.message)||String(e);if(i<2)await new Promise(r=>setTimeout(r,1500))}
      }
      if(!dlOk){updState="err";updSlow=false;updMsg=tx("The download did not finish. Check your connection and tap Retry.")+(why?" ("+why.slice(0,80)+")":"");render();return}
      dlDone=true;console.log("update: download done");updMsg=tx("Download finished. Opening the installer...");render();
    }
    console.log("update: install call");const r=await B.install();
    if(r&&r.needsPermission){console.log("update: needs permission");updState="perm";updMsg=tx("Android needs your OK to install from this app. Allow it, come back and tap Install.")}
    else{updState="idle";updSlow=false;updMsg=tx("Installer opened. Tap Install in it. Nothing opened? Tap Update the app again.");
      if(!instRetried){instRetried=true;const t0=Date.now();setTimeout(async()=>{if(!document.hidden&&Date.now()-t0<9000){console.log("update: installer did not appear, retrying once");try{await B.install()}catch(e){console.warn("update: retry failed",e&&e.message)}}},3000)}}
  }catch(e){updState="err";updMsg=tx("Could not open the installer. Tap Retry.")}
  render();
}
async function checkUpdate(manual){
  const B=nat();
  if(!B||!B.version){if(manual){chkMsg=tx("This is the web version. It updates by itself.");render()}return}
  if(manual){chkMsg=tx("Checking...");render()}
  try{
    curBuild=(await B.version()).code;
    let n=0;
    for(let i=0;i<4&&!n;i++){
      try{const sd=await getDoc(doc(db,"state","notified"));const dd=sd.data()||{};n=Number(dd.apkBuild)||0;updNotes=(lang==="he"&&dd.apkNotesHe)||dd.apkNotes||"";APK_URL=APK_BASE+"latest/CleanRota.apk";try{const pd=(await getDoc(doc(db,"people",slug(me)))).data()||{};const tb=Number(dd.testBuild)||0;if(pd.beta===true&&tb>n){n=tb;APK_URL=APK_BASE+"test/CleanRota.apk";updNotes=(lang==="he"&&dd.testNotesHe)||dd.testNotes||updNotes}}catch(_){}}catch(_){}
      if(!n&&i<3)await new Promise(r=>setTimeout(r,1500));
    }
    if(!n){
      let r;try{r=await fetch("https://api.github.com/repos/littlerocketapps/housemates-rota/releases/tags/latest",{cache:"no-store"})}catch(_){throw new Error(tx("no connection to the update server. Tap Check for updates again"))}
      if(!r.ok)throw new Error("server answered "+r.status);
      const m=/build=(\d+)/.exec((await r.json()).body||"");
      if(!m)throw new Error("no version info");
      n=Number(m[1]);
    }
    if(n>curBuild){if(!updateAvail){dlDone=false;instRetried=false}updateAvail=true;chkMsg=tx("Build {0} is available. You have build {1}.",n,curBuild)}
    else chkMsg=tx("You have the latest version (build {0}).",curBuild);
    render();
  }catch(e){if(manual){chkMsg=tx("Could not check: {0}",(e&&e.message)||e);render()}}
}
async function askBattery(force){
  const B=nat();
  if(!B||!B.status)return "old";
  try{
    const s=await B.status();if(s.unrestricted)return "ok";
    if(!force&&localStorage.getItem("battAsked"))return "asked";
    await B.request();localStorage.setItem("battAsked","1");return "asked";
  }catch(e){return "err:"+((e&&e.message)||e)}
}
async function reportApp(){
  try{
    const B=nat();let build=null;
    if(B&&B.version){try{build=(await B.version()).code}catch(_){}}
    let ns=null;if(B&&B.notifStatus){try{ns=await B.notifStatus()}catch(_){}}
    await setDoc(doc(db,"people",slug(me)),{appInfo:{native:!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform()),battery:!!B,build,notifOn:ns?!!ns.enabled:null,chan:ns&&ns.importance!==undefined?ns.importance:null,sdk:ns&&ns.sdk||null,at:Date.now()}},{merge:true});
  }catch(_){}
}
const openTapData=d=>{if(!d)return false;
  if(d.type==="feedback"){tab="set";
    if(me==="Shloime S."){const f=d.fid&&fbList.find(x=>x.id===d.fid);if(f){openThread=userKeyOf(f);settingsPage="thread";markUserSeen(openThread);chatScroll=true}else settingsPage="inbox"}
    else settingsPage="feedback";
    render();window.scrollTo(0,0);return true}
  if(d.type==="update"||/update available|יש עדכון/i.test(String(d.title||""))){tab="set";settingsPage="version";render();window.scrollTo(0,0);checkUpdate(true);return true}
  return false};
const pollTap=async()=>{try{const B=nat();if(B&&B.pendingTap){const d=await B.pendingTap();if(d&&Object.keys(d).length){console.log("push tap:",JSON.stringify(d));openTapData(d)}}}catch(_){}};
function hookFg(){
  try{const P=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.PushNotifications;
    if(P&&!window.__fgHooked){window.__fgHooked=1;P.addListener("pushNotificationReceived",n=>showBanner(n&&n.title,n&&n.body));
      P.addListener("pushNotificationActionPerformed",a=>{const n=(a&&a.notification)||{};const d=n.data||{};if(n.title&&!d.title)d.title=String(n.title);openTapData(d)})}}catch(_){}
}
function showBanner(title,body){
  try{
    const old=document.getElementById("fgbanner");if(old)old.remove();
    const d=document.createElement("div");d.id="fgbanner";
    d.style.cssText="position:fixed;left:12px;right:12px;top:calc(env(safe-area-inset-top,0px) + 12px);z-index:9999;background:#0f766e;color:#fff;border-radius:14px;padding:12px 14px;box-shadow:0 6px 20px rgba(0,0,0,.25);font-size:15px";
    const t=document.createElement("b");t.textContent=title||"Clean Rota";const br=document.createElement("div");br.textContent=body||"";
    d.appendChild(t);d.appendChild(br);d.onclick=()=>d.remove();document.body.appendChild(d);
    setTimeout(()=>{if(d.parentNode)d.remove()},10000);
  }catch(_){}
}
async function disablePush(){
  // Switch off at once on this phone. The server copy is updated in the background, because a slow
  // connection must not hold the toggle (a redraw while waiting used to flip it back on).
  pushState="off";localStorage.setItem("pushOn","0");render();
  try{
    const P=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.PushNotifications;
    if(!P&&"serviceWorker" in navigator){try{const reg=await navigator.serviceWorker.ready;const sub=await reg.pushManager.getSubscription();if(sub)await sub.unsubscribe()}catch(_){}}
    setDoc(doc(db,"people",slug(me)),{fcm:[],webSubs:[]},{merge:true}).catch(()=>{});
  }catch(_){}
}
async function enablePush(){
  err="";const prevPush=localStorage.getItem("pushOn");localStorage.setItem("pushOn","1");
  try{
    const P=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.PushNotifications;
    if(P){
      const r=await P.requestPermissions();
      if(r.receive!=="granted"){if(prevPush===null)localStorage.removeItem("pushOn");else localStorage.setItem("pushOn",prevPush);err=tx("Notifications are blocked. Allow them in the phone's app settings.");render();return}
      P.addListener("registration",t=>saveDevice("fcm",t.value));
      hookFg();
      P.addListener("registrationError",e=>{err=tx("Push setup failed: {0}",JSON.stringify(e));render()});
      await P.register();
    }else{
      if(!("serviceWorker" in navigator)||!("PushManager" in window)){err=tx("This browser can't do notifications. On iPhone: Share > Add to Home Screen, then open the app from the home screen.");render();return}
      if(await Notification.requestPermission()!=="granted"){err=tx("Notifications are blocked in this browser.");render();return}
      const reg=await navigator.serviceWorker.ready;
      const sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(VAPID)});
      await saveDevice("webSubs",JSON.stringify(sub));
    }
    pushState="on";localStorage.setItem("pushOn","1");
  }catch(e){if(prevPush===null)localStorage.removeItem("pushOn");else localStorage.setItem("pushOn",prevPush);err=tx("Could not turn on notifications: {0}",e.message||e)}
  render();
}
const HOURS=[16,17,18,19,20];
const hoursOf=p=>p.reminderHours&&p.reminderHours.length?p.reminderHours:(p.reminderHour?[p.reminderHour]:[]);
const fmtH=x=>lang==="he"?x+":00":((x+11)%12+1)+":00 "+(x<12?"AM":"PM");
const chips=sel=>HOURS.map(x=>`<button class="chip ${sel.includes(x)?"on":""}" data-h="${x}">${fmtH(x)}</button>`).join("")+`<button class="chip ${sel.length===HOURS.length?"on":""}" data-hall="1">${tx("Select all")}</button>`;
const saveHours=arr=>setDoc(doc(db,"people",slug(me)),{reminderHours:arr,reminderHour:arr[0]},{merge:true});
const full0=n=>n?esc0((profiles[slug(n)]||{}).name||n):"";
const full=n=>bidi(full0(n));
const hi=()=>`<div class="hi">${tx("Signed in as {0}","<b>"+(full(me)||"...")+"</b>")}</div>`;
function myOpenDays(){
  const t=rotaDay(),out=[];
  for(let i=0;i<=30;i++){const s=fromNum(dayNum(t)+i);
    if(kind(s)==="single"&&assignee(s)===me&&!isDone(s)&&!swaps.some(w=>w.status==="open"&&w.from===me&&w.date===s))out.push(s)}
  return out;
}
function pwf(id,ph,ac){return `<div class="pw"><input id="${id}" type="password" placeholder="${ph}" autocomplete="${ac}" dir="auto"><button type="button" class="eye" data-eye="${id}" aria-label="${tx("Show password")}">&#128065;</button></div>`}
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-eye]");if(!b)return;e.preventDefault();const i=document.getElementById(b.dataset.eye);if(!i)return;const show=i.type==="password";i.type=show?"text":"password";b.classList.toggle("on",show);b.setAttribute("aria-label",show?tx("Hide password"):tx("Show password"))});
const ini=n=>(n||"").split(" ").map(w=>w[0]||"").join("").slice(0,2).toUpperCase();
function weekStrip(t){
  const start=dayNum(t)-dowOf(t),L=lang==="he"?["א","ב","ג","ד","ה","ו","ש"]:["S","M","T","W","T","F","S"];let c="",total=0,got=0;
  for(let i=0;i<7;i++){
    const s=fromNum(start+i),k=kind(s),d=isDone(s),isT=s===t,past=dayNum(s)<dayNum(t);
    let cls="wd",inner="";
    if(k==="shabbat"){cls+=" sh";inner="&middot;"}
    else{total++;if(d){got++;cls+=" ok";inner="&#10003;"}else if(past&&daysNet){cls+=" miss";inner="&times;"}else if(past){inner="&middot;"}else inner=k==="everyone"?tx("All"):ini(assignee(s))}
    if(isT)cls+=" now";
    c+=`<div class="${cls.indexOf("wd")>=0?"wcol":""}"><span class="wl">${L[i]}</span><span class="${cls}">${inner}</span></div>`;
  }
  return {html:`<div class="wk">${c}</div>`,got,total};
}
function streakOf(t){
  let n=0,i=isDone(t)?0:1;
  for(let guard=0;guard<400;guard++,i++){const s=fromNum(dayNum(t)-i);const k=kind(s);if(k==="shabbat")continue;if(isDone(s))n++;else break}
  if(isDone(t)&&kind(t)!=="shabbat")n++;
  return n;
}
function ratingTarget(t){
  const ok=s=>{const d=days[s];return d&&d.done&&d.doneBy&&!d.backfilled&&kind(s)==="single"};
  if(ok(t))return t;
  for(let i=1;i<=4;i++){const y=fromNum(dayNum(t)-i);if(ok(y))return y}
  return "";
}
const demoRate=()=>{const p=people[slug(me)]||{};return p.beta===true&&p.ratingDemo===true};
function ratingHtml(t){
  const s=ratingTarget(t);
  if(!s){if(!demoRate())return "";
    return `<div class="rate"><div class="rq">${tx("How was {0}'s cleaning?","Sample")} <span class="rd">${tx("preview, not saved")}</span></div><div class="rb"><button class="${demoVote===1?"on":""}" data-demo="1">&#128077; ${tx("Good job")} <span class="rn">${1+(demoVote===1?1:0)}</span></button><button class="${demoVote===-1?"on":""}" data-demo="-1">&#128078; ${tx("Not a good job")} <span class="rn">${demoVote===-1?1:0}</span></button></div></div>`}
  const d=days[s],ty=tallyRatings(d.ratings,d.doneBy,d.doneAt),first=bidi(full0(d.doneBy).split(" ")[0]);
  const cnt=ty.up+ty.down?`<div class="rs">${tx("Ratings: {0} good, {1} not good",ty.up,ty.down)}</div>`:"";
  if(d.doneBy===me)return cnt?`<div class="rate"><div class="rq">${tx("Ratings: {0} good, {1} not good",ty.up,ty.down)}</div></div>`:"";
  const mine=(d.ratings&&d.ratings[slug(me)])||null,cur=mine&&mine.t===(d.doneAt||0)?mine.v:0;
  return `<div class="rate"><div class="rq">${tx("How was {0}'s cleaning?",first)}${s!==t?` <span class="rd">${fmt(s)}</span>`:""}</div><div class="rb"><button class="${cur===1?"on":""}" data-rate="1" data-day="${s}">&#128077; ${tx("Good job")} <span class="rn">${ty.up}</span></button><button class="${cur===-1?"on":""}" data-rate="-1" data-day="${s}">&#128078; ${tx("Not a good job")} <span class="rn">${ty.down}</span></button></div></div>`;
}
const tmrw=t=>{const n=fromNum(dayNum(t)+1),kk=kind(n);return kk==="shabbat"?tx("Shabbat"):kk==="everyone"?tx("Everyone"):full(assignee(n))};
function waitPill(){const n=new Date(Date.now()-8*3600*1000),m=(MARK_FROM-8-n.getHours())*60-n.getMinutes(),pct=Math.max(0,Math.min(100,100-m/((MARK_FROM-8)*60)*100));
  return `<div class="wC"><div class="wCt">&#128339; ${tx("Cleaning duty starts at {0}",fmtH(MARK_FROM))}</div><div class="bar"><div style="width:${pct}%"></div></div></div>`}
function viewToday(){
  const t=rotaDay(),k=kind(t),who=assignee(t),done=isDone(t),mine=k==="single"&&who===me;
  const sf=days[t]&&days[t].swappedFrom;
  let h=hi()+`<h1>${tx("Today, {0}",fmt(t))}</h1><div class="card hero full">`;
  if(k==="shabbat")h+=`<div class="big">${tx("Shabbat")}</div><div class="sub">${tx("No cleaning today. Everyone cleans after Shabbat ends.")}</div>`;
  else{
    h+=`<div class="sub">${tx("On duty today")}</div><div class="big">${k==="everyone"?tx("Everyone"):full(who)}</div>`;
    if(k==="single"&&sf&&sf!==who)h+=`<div class="sub">&#8644; ${tx("swapped from {0}",full(sf))}</div>`;
    if(mine)h+=`<div class="sub">${tx("That's you.")}</div>`;
    if(done&&days[t].doneBy===me)h+=`<div class="cheer">&#127881; ${tx("Congratulations, and thank you!")}</div>`;
    h+=done?`<div class="status ok">&#10003; ${tx("Done")}</div>${days[t].doneBy===me?"":`<div class="sub who">${tx("{0} cleaned today",full(days[t].doneBy))}</div>`}`:(!daysLoaded?`<div class="status">&hellip;</div>`:!markOpen()?waitPill():`<div class="status bad late">${tx("Not done yet")}</div>`);
    if(done&&k==="single"&&days[t].doneBy!==who)h+=`<div class="sub">${tx("Scheduled: {0}",full(who))}</div>`;
    if(done)h+=(k==="everyone"||mine||days[t].doneBy===me)?`<button class="sm" id="undo">${tx("Undo")}</button>`:"";
    else if(!markOpen()&&daysLoaded)h+=(mine?`<div class="waitnote">${tx("Your turn today.")}</div>`:"");
    else if(k==="everyone"||mine)h+=`<div class="slide" id="slide"><div class="slabel">${tx(k==="everyone"?"Slide to say you cleaned":"Slide to mark done")}</div><div class="thumb" id="thumb">&#10140;</div></div>`;
    if(!done&&mine)h+=`<button class="ghost" id="swap">${tx("Can't today? Ask for a swap")}</button>`;
  }
  h+=ratingHtml(t);
  {const o=localStorage.getItem("todayOpt")||"C",w=weekStrip(t),st=streakOf(t);
   let x="";
   if(o==="A"||o==="C")x+=`<div class="wkt">${tx("This week")}</div>${w.html}`;
      if(x)h+=`<div class="extra">${x}</div>`}
  h+=`</div>`;
  return h;
}
function viewCal(){
  const t=todayStr();if(!viewMonth)viewMonth=t.slice(0,7);
  const [y,m]=viewMonth.split("-").map(Number);
  let h=`<h1>${MONTHS[m-1]} ${y}</h1><div class="row"><button class="sm" id="pm">${tx("Previous")}</button><button class="sm" id="nm">${tx("Next")}</button></div>${viewMonth!==t.slice(0,7)?`<button class="ghost" id="tdy">${tx("Back to today")}</button>`:""}<div class="grid">`;
  h+=DOW.map(d=>`<div class="dow">${d}</div>`).join("");
  const dk=Object.keys(days).filter(x=>days[x]&&days[x].done).sort(),floor=dk[0]||t;
  const first=`${viewMonth}-01`,lead=dowOf(first),dim=new Date(Date.UTC(y,m,0)).getUTCDate();
  for(let i=0;i<lead;i++)h+=`<div></div>`;
  for(let d=1;d<=dim;d++){
    const s=`${viewMonth}-${String(d).padStart(2,"0")}`,k=kind(s),past=s<t,done=isDone(s),miss=daysNet&&past&&!done&&k!=="shabbat"&&s>=floor;
    const sw=days[s]&&days[s].swappedFrom&&days[s].swappedFrom!==assignee(s)?"&#8644;":"";
    const by=done&&k==="single"&&days[s].doneBy&&days[s].doneBy!==assignee(s)?"<br>"+tx("by {0}",bidi(full0(days[s].doneBy).split(" ")[0])):"";
    const label=sw+(k==="single"?(assignee(s)===me?tx("You"):`<span class="shab">${assignee(s).startsWith("Ari")?assignee(s):assignee(s).split(" ")[0]}</span>`):k==="everyone"?tx("All"):"<span class=\"shab\">"+tx("Shabbat")+"</span>");
    const cls=["cell",s===t?"today":"",done?"done":"",miss?"miss":"",k==="shabbat"?"off":"",(k==="single"&&assignee(s)===me)?"mine":""].join(" ");
    let tally="";
    if(done&&k==="single"&&days[s].doneBy){const ty=tallyRatings(days[s].ratings,days[s].doneBy,days[s].doneAt);if(ty.up+ty.down)tally=`<div class="tl"><i class="u">${ty.up}</i><i class="d">${ty.down}</i></div>`}
    let sc="";
    if(done&&k==="single"&&days[s].doneBy){const ty=tallyRatings(days[s].ratings,days[s].doneBy,days[s].doneAt);if(ty.up+ty.down)sc=` <span class="sc ${ty.net>0?"up":ty.net<0?"dn":"ze"}">${ty.net>0?"+"+ty.net:ty.net}</span>`}
    h+=`<div class="cell ${cls}${s===calSel?" sel":""}" data-cal="${s}"><b>${d}</b>${done?tally:label}</div>`;
  }
  h+=`</div>`;
  if(calSel&&calSel.slice(0,7)===viewMonth&&kind(calSel)!=="shabbat"){
    const s=calSel,d=days[s],k=kind(s),done=isDone(s);
    let b=`<div class="big" style="font-size:18px">${fmt(s)}</div>`;
    if(done&&d.doneBy)b+=`<div class="sub">${tx("Cleaned by {0}",full(d.doneBy))}</div>`;
    else if(k==="single")b+=`<div class="sub">${s<t?tx("Not done"):tx("Scheduled: {0}",full(assignee(s)))}</div>`;
    else b+=`<div class="sub">${s<t?tx("Not done"):tx("Everyone")}</div>`;
    if(done&&k==="single"&&d.doneBy){const ty=tallyRatings(d.ratings,d.doneBy,d.doneAt);
      b+=ty.up+ty.down?`<div class="sub" style="margin-top:6px;color:var(--ink)">&#128077; ${ty.up} &nbsp; &#128078; ${ty.down} &nbsp; (${ty.net>0?"+":""}${ty.net})</div>`:`<div class="sub" style="margin-top:6px">${tx("No ratings yet")}</div>`}
    h+=`<div class="card">${b}</div>`;
  }
  h+=`<div class="card"><div class="sub"><span class="pill ok">${tx("Green")}</span> ${tx("done")} &nbsp; <span class="pill bad">${tx("Red")}</span> ${tx("not done")} &nbsp; &#8644; ${tx("swapped")}<br>${tx("Friday: everyone cleans. Motzaei Shabbat: everyone cleans.")}</div></div>`;
  return h;
}
function viewSwaps(){
  const t=rotaDay();
  const live=s=>s.status==="open"&&s.date>=t&&!isDone(s.date);
  const others=swaps.filter(s=>live(s)&&s.from!==me).sort((a,b)=>a.date<b.date?-1:1);
  const mine=[];for(let i=0;i<=30;i++){const s=fromNum(dayNum(t)+i);if(kind(s)==="single"&&assignee(s)===me&&!isDone(s))mine.push(s)}
  let h=hi()+`<h1>${tx("Swaps")}</h1>`;
  if(note)h+=`<div class="card okbox" data-swipe="note">${note}</div>`;
  h+=`<div class="card"><div class="big" style="font-size:20px">${tx("Your clean days")}</div>`;
  if(!mine.length)h+=`<div class="sub">${tx("You have no clean days in the next 30 days, so there is nothing to swap.")}</div>`;
  else{
    h+=`<div class="sub">${tx("Ask for a swap on a day you can't do. Someone else takes it and you take one of theirs.")}</div>`;
    for(const s of mine){
      const o=openFor(s);
      h+=`<div class="row dayrow"><b>${fmt(s)}</b>`+(o?`<span><span class="pill ok">${tx("Requested")}</span> <button class="sm" data-cancel="${esc0(o.id)}">${tx("Cancel")}</button></span>`:`<button class="sm pri" data-open="${esc0(s)}">${tx("Ask for a swap")}</button>`)+`</div>`;
      if(!o&&swapOpen===s)h+=`<div class="swapform"><input id="swm" maxlength="200" dir="auto" placeholder="${tx("Message (optional)")}" value="${esc0(swapMsg)}"><div class="swapbtns"><button class="sm pri" data-ask="${esc0(s)}">${tx("Submit")}</button> <button class="sm" data-close="1">${tx("Cancel")}</button></div></div>`;
    }
  }
  h+=`</div><h2>${tx("Open requests from others")}</h2>`;
  if(!others.length)h+=`<div class="card sub">${tx("No open swap requests from others.")}</div>`;
  for(const s of others){
    h+=`<div class="card">${tx("{0} can't clean on {1}","<b>"+full(s.from)+"</b>","<b>"+fmt(s.date)+"</b>")}${s.msg?`<div class="sub">"${esc0(s.msg)}"</div>`:""}<button class="pri" data-accept="${esc0(s.id)}">${tx("I'll take it")}</button></div>`;
  }
  const rec=swaps.filter(s=>s.status==="accepted").sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)).slice(0,5);
  if(rec.length){h+=`<h2>${tx("Recent swaps")}</h2>`;for(const s of rec)h+=`<div class="card sub">${tx("{0} took {1} from {2}",full(s.acceptedBy),fmt(s.date),full(s.from))}</div>`}
  return h;
}
const isAndroid=/Android/i.test(navigator.userAgent);
const nativeBattery=()=>window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.Battery;
const fbMs=f=>{const c=f.createdAt;return c&&typeof c.toMillis==="function"?c.toMillis():(typeof c==="number"?c:(f.at||0))};
const tsMs=v=>v&&typeof v.toMillis==="function"?v.toMillis():(typeof v==="number"?v:0);
const fbDraft={};let openThread="",chatScroll=false,fbMenu="",fbChatShot="",fbLoaded=false,fbLdF=false,fbLdM=false;
const lastUserAt=f=>fbMsgs.reduce((mx,m)=>m.fid===f.id&&m.from==="user"?Math.max(mx,tsMs(m.at)):mx,0);
const unread=f=>{const after=fbMsgs.reduce((n,m)=>m.fid===f.id&&m.from==="user"&&tsMs(m.at)>tsMs(f.ownerSeenAt)?n+1:n,0);return f.ownerSeen?after:1+after};
const lastAct=f=>Math.max(fbMs(f),...fbMsgs.filter(m=>m.fid===f.id).map(m=>tsMs(m.at)),Number(f.replyAt)||0);
const userKeyOf=f=>f.uid||("by:"+(f.by||f.name||"?"));
const userChats=()=>{const g={};fbList.forEach(f=>{const k=userKeyOf(f);const c=g[k]=g[k]||{key:k,uid:"",name:"",docs:[]};c.docs.push(f);if(!c.name&&(f.name||f.by))c.name=f.name||f.by;if(!c.uid&&f.uid)c.uid=f.uid});Object.values(g).forEach(c=>{if(!c.name)c.name="?"});return Object.values(g)};
const chatUnread=g=>g.docs.reduce((n,f)=>n+unread(f),0);
const chatLastAct=g=>Math.max(...g.docs.map(lastAct));
const chatItems=g=>{const ids={};g.docs.forEach(f=>ids[f.id]=1);const it=[];
  g.docs.forEach(f=>{it.push({from:"user",text:f.text||"",at:fbMs(f),shot:f.shot,logs:f.logs,fid:f.id,rep:parseReport(f.text),n:f.n});
    if(f.reply)it.push({from:"team",text:f.reply,at:Number(f.replyAt)||fbMs(f)+1});
    if(f.ownerReply)it.push({from:"team",text:f.ownerReply,at:Number(f.ownerReplyAt)||fbMs(f)+2})});
  fbMsgs.forEach(m=>{if(ids[m.fid])it.push({from:m.from==="user"?"user":"team",text:m.text||"",at:tsMs(m.at),shot:m.shot})});
  return it.sort((x,y)=>x.at-y.at)};
const initials=n=>String(n||"?").trim().split(/\s+/).map(w=>[...w][0]).filter(Boolean).slice(0,2).join("").toUpperCase();
function markMineSeen(){if(me==="Shloime S."||!user)return;fbList.forEach(f=>{if(f.uid===user.uid&&f.seen===false)updateDoc(doc(db,"feedback",f.id),{seen:true}).catch(()=>{})})}
function markUserSeen(key){if(me!=="Shloime S."||!key)return;const g=userChats().find(x=>x.key===key);if(!g)return;g.docs.forEach(f=>{if(unread(f))updateDoc(doc(db,"feedback",f.id),{ownerSeen:true,ownerSeenAt:Math.max(Date.now(),lastUserAt(f)+1)}).catch(()=>{})})}
const CATS=[["today","Today / clean day"],["rota","Calendar / rota"],["swaps","Swaps"],["notif","Notifications"],["settings","Settings"],["other","Something else"]];
const SEVS=[["minor","Minor inconvenience"],["broken","Something isn't working properly"],["cantuse","I can't use an important part of the app"]];
const STATUS=[["received","Received"],["progress","In progress"],["waiting","Waiting for information"],["planned","Planned"],["fixed","Fixed"],["declined","Declined"],["closed","Closed"]];
const stLab=k=>{const f=STATUS.find(x=>x[0]===k);return f?f[1]:"Received"};
const catLab=k=>{const f=CATS.find(x=>x[0]===k);return f?f[1]:k};
const sevLab=k=>{const f=SEVS.find(x=>x[0]===k);return f?f[1]:k};
const parseReport=t=>{if(typeof t!=="string"||!t.startsWith("#R#"))return null;const i=t.indexOf("\n");if(i<0)return null;try{const j=JSON.parse(decodeURIComponent(t.slice(3,i)));return{k:j.k==="f"?"feature":"bug",c:j.c||"",s:j.s||"",w:j.w||"",desc:t.slice(i+1)}}catch(e){return null}};
const statusFor=fid=>{let s="received",t=-1;fbMsgs.forEach(m=>{if(m.fid===fid&&typeof m.text==="string"&&m.text.startsWith("#S#")){const a=tsMs(m.at);if(a>=t){t=a;s=m.text.slice(3).split("#")[0]}}});return s};
const previewTxt=m=>{if(m.rep)return m.rep.desc;if(typeof m.text==="string"&&m.text.startsWith("#S#"))return tx("Report status")+": "+tx(stLab(m.text.slice(3).split("#")[0]));return m.text||""};
const diagLog=()=>{try{
  const ua=navigator.userAgent,and=(ua.match(/Android ([\d.]+)/)||[])[1]||"",dev=(ua.match(/;\s*([^;)]+?)\s*Build\//)||[])[1]||"";
  const head=["app_build="+(curBuild||0),"android="+and,"device="+dev,"screen="+innerWidth+"x"+innerHeight,"lang="+lang,"net="+(navigator.onLine?"online":"offline"),"ts="+new Date().toISOString()];
  const badRx=[/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/gi,/eyJ[\w-]+\.[\w-]+\.[\w-]+/g,/data:image\/[a-z]+;base64,[A-Za-z0-9+/=]+/gi];
  const badTx=[];NAMES.forEach(n=>{badTx.push(n,slug(n))});
  const clean=x=>{let v=String(x);badRx.forEach(r=>{v=v.replace(r,"[x]")});badTx.forEach(t=>{if(t)v=v.split(t).join("[x]")});return v.slice(0,300)};
  const tail=(window.__logs||[]).slice(-200).map(clean).filter(v=>v.trim());
  return (head.join("\n")+"\n"+tail.join("\n")).slice(-14000)}catch(e){return "app_build="+(curBuild||0)}};
let rf=null;
const fbPend={};
const doSend=async(mid,lid,p)=>{
  const asOwner=settingsPage==="thread";
  const cid="c"+Date.now()+Math.floor(Math.random()*10000);
  fbPend[cid]={text:p.text,shot:p.shot||"",kind:p.kind||"bug",logs:p.logs||"",mid,lid,at:Date.now(),failed:false};
  fbDraft[mid]="";fbChatShot="";chatScroll=true;render();
  try{
    if(!lid){if(asOwner)throw new Error("owner");const body={uid:user.uid,kind:p.kind||"bug",text:p.text.slice(0,1000),createdAt:serverTimestamp(),build:curBuild||0,name:me};if(p.shot)body.shot=p.shot;if(p.logs)body.logs=p.logs;await addDoc(collection(db,"feedback"),body)}
    else{const f=fbList.find(x=>x.id===lid);if(!f)throw new Error("gone");const owner=asOwner;const m0={fid:lid,uid:f.uid,from:owner?"team":"user",text:p.text.slice(0,1000),at:serverTimestamp()};if(p.shot)m0.shot=p.shot;await addDoc(collection(db,"fbmsgs"),m0);if(owner)updateDoc(doc(db,"feedback",lid),{ownerSeen:true,ownerSeenAt:Date.now()+1}).catch(()=>{})}
    delete fbPend[cid];
  }catch(e){if(fbPend[cid])fbPend[cid].failed=true}
  render()};
const repCard=(m,owner)=>{
  const st=statusFor(m.fid),kb=m.logs?Math.max(1,Math.round(m.logs.length/1024)):0;
  return `<div style="max-width:92%;margin:4px 0;background:var(--card,#fff);border:1px solid var(--line,#cfe6e1);border-inline-start:3px solid var(--accent,#0f9d8a);border-radius:14px;padding:10px 12px;color:var(--ink,inherit)">
   <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b style="font-size:14px">${tx(m.rep.k==="bug"?"Bug report":"Feature suggestion")}${m.n?" #"+m.n:""}</b><span class="pill" style="background:var(--soft);color:var(--acc)">${tx(stLab(st))}</span></div>
   <div dir="auto" style="white-space:pre-wrap;font-size:15px;margin:6px 0">${esc0(m.rep.desc)}</div>
   ${m.rep.c?`<div class="sub" style="font-size:12px">${tx(catLab(m.rep.c))}${m.rep.s?" · "+tx(sevLab(m.rep.s)):""}</div>`:""}
   ${m.rep.w?`<div class="sub" dir="auto" style="font-size:12px;white-space:pre-wrap">${esc0(m.rep.w)}</div>`:""}
   <div class="sub" style="font-size:12px;margin-top:4px">${m.rep.k==="bug"?(m.logs?tx("Diagnostic log attached")+" · "+kb+" KB":tx("No log attached"))+" · ":""}${tx("Submitted")} ${new Date(m.at).toLocaleString()}</div>
   ${typeof m.shot==="string"&&m.shot.startsWith("data:image/jpeg;base64,")?`<button class="chip" data-shot="${esc0(m.fid)}" style="margin:4px 0;min-height:36px;font-size:13px">📎 ${tx("Screenshot")}</button>`:""}
   ${owner?`<div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:6px">${STATUS.filter(x=>x[0]!=="received").map(([k,l])=>`<button class="chip ${st===k?"on":""}" data-fst="${m.fid}|${k}" style="flex:none;width:auto;min-height:0;padding:3px 10px;font-size:12px">${tx(l)}</button>`).join("")}</div>`:""}
  </div>`};
const chatList=()=>userChats().sort((a,b)=>chatLastAct(b)-chatLastAct(a)).map(g=>{const it=chatItems(g),l=it[it.length-1]||{from:"user",text:""},u=chatUnread(g);
  return `<button class="setrow" data-chat="${esc0(g.key)}" style="align-items:center;text-align:start"><span style="width:40px;height:40px;border-radius:50%;background:var(--accent,#0f9d8a);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;flex:none">${esc0(initials(g.name))}</span><span style="min-width:0;flex:1;margin-inline-start:10px"><span style="display:block;${u?"font-weight:700":""}">${esc0(g.name)}</span><span dir="auto" class="sub" style="display:block;${u?"font-weight:700":""};overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${l.from==="user"?"":tx("Team")+": "}${esc0(previewTxt(l))}</span></span><span style="flex:none;text-align:end;margin-inline-start:8px"><span class="sub" style="display:block;font-size:11px">${new Date(chatLastAct(g)).toLocaleString()}</span>${u?`<span style="background:var(--accent,#0f9d8a);color:#fff;border-radius:11px;min-width:22px;height:22px;line-height:22px;display:inline-block;text-align:center;font-size:12px;font-weight:700;padding:0 6px">${u}</span>`:""}</span></button>`}).join("");
const chatView=(g,owner)=>{
  const it=chatItems(g);
  const bub=it.map(m=>{
    if(typeof m.text==="string"&&m.text.startsWith("#S#")){const sk=m.text.slice(3).split("#")[0];return `<div class="sub" style="text-align:center;margin:8px 0;font-size:12px">${tx("Report status")}: ${tx(stLab(sk))} · ${new Date(m.at).toLocaleString()}</div>`}
    if(m.rep)return repCard(m,owner);
    const mine=owner?m.from==="team":m.from==="user";
    const att=(typeof m.shot==="string"&&m.shot.startsWith("data:image/jpeg;base64,")?`<button class="chip" data-shot="${esc0(m.fid)}" style="margin:4px 0">📎 ${tx("Screenshot")} · ${Math.max(1,Math.round(m.shot.length*0.75/1024))} KB</button>`:"")+(typeof m.logs==="string"&&m.logs?`<details style="margin:4px 0"><summary class="sub">📎 ${tx("App logs")}</summary><pre style="white-space:pre-wrap;word-break:break-all;font-size:11px;max-height:240px;overflow:auto">${esc0(m.logs)}</pre></details>`:"");
    return `<div style="max-width:85%;${mine?"margin-left:auto;background:var(--accent,#0f9d8a);color:#fff":"margin-right:auto;background:var(--card,#fff);border:1px solid var(--line,#cfe6e1);color:var(--ink,inherit)"};border-radius:14px;padding:7px 11px;margin-top:3px;margin-bottom:3px"><div dir="auto" style="white-space:pre-wrap;font-size:15px">${esc0(m.text)}</div>${att}<div style="font-size:10px;opacity:.65;text-align:end">${new Date(m.at).toLocaleString()}</div></div>`}).join("");
  let rcpt="";
  if(!owner){let lu=-1;it.forEach((m,i)=>{if(m.from==="user")lu=i});
    const teamAfter=lu>=0&&it.slice(lu+1).some(m=>m.from==="team");
    const d0=lu>=0&&g.docs.find(d=>d.id===it[lu].fid);
    rcpt=(lu>=0?`<div class="sub" style="margin-top:4px;text-align:end">${(teamAfter||(d0&&d0.ownerSeen))?"✓ "+tx("Seen by the team"):tx("Not seen yet")}</div>`:"")+(it.length&&!it.some(m=>m.from==="team")?`<div class="sub">${tx("Thank you, we received your message. A reply will follow shortly.")}</div>`:"")}
  const last=g.docs.slice().sort((a,b)=>fbMs(b)-fbMs(a))[0];
  const lid=last&&last.uid?last.id:"",mid=lid||"new";
  const box=`<div class="chatbar" dir="ltr"><input type="file" id="fbchatfile" accept="image/jpeg,image/png" style="display:none">${owner?"":`<div class="cbacts"><button data-rf="bug">${tx("Report a bug")}</button><button data-rf="feature">${tx("Suggest a feature")}</button></div>`}<div class="cbwrap">${owner?`<button data-fmenu="${mid}" aria-label="Menu" class="cbmenu"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg></button>`:""}<label for="fbchatfile" aria-label="${tx("Add screenshot (optional)")}" class="cbclip"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l8.57-8.57A4 4 0 1118 8.84l-8.59 8.57a2 2 0 01-2.83-2.83l8.49-8.48"/></svg></label><textarea class="fbr" data-fid="${mid}" maxlength="1000" rows="1" placeholder="${tx("Write your message")}">${esc0(fbDraft[mid]||"")}</textarea><button data-fsend="${lid}" aria-label="${tx("Send reply")}" class="cbsend"><svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><path d="M3.4 20.4l17.4-7.5c.8-.35.8-1.45 0-1.8L3.4 3.6c-.66-.29-1.39.2-1.39.91L2 9.12c0 .5.37.93.87.99L17 12 2.87 13.88c-.5.07-.87.5-.87 1l.01 4.61c0 .72.73 1.2 1.39.91z"/></svg></button></div>${fbChatShot?`<div class="sub" style="margin-top:6px"><img src="${fbChatShot}" alt="" style="max-height:70px;border-radius:8px;vertical-align:middle"> <button class="chip" data-fshotx2="1">${tx("Remove screenshot")}</button></div>`:""}${fbMenu===mid?`<div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">${lid&&owner?`<button class="chip" data-fseen="${lid}" style="flex:none;width:auto;min-height:0;padding:4px 12px;font-size:13px">${tx("Mark unread")}</button>`:""}${owner?"":`<button class="chip ${fbKind==="bug"?"on":""}" data-fk="bug" style="flex:none;width:auto;min-height:0;padding:4px 12px;font-size:13px">${tx("Bug")}</button><button class="chip ${fbKind==="feature"?"on":""}" data-fk="feature" style="flex:none;width:auto;min-height:0;padding:4px 12px;font-size:13px">${tx("Feature request")}</button>`}</div>`:""}</div>`;
  const empty=it.length||owner?(it.length?"":`<div class="sub" style="text-align:center;margin:18px 0">${tx("No feedback yet.")}</div>`):`<div class="sub" style="text-align:center;margin:14px 0 6px;font-size:11px">${new Date().toLocaleDateString()}</div><div style="max-width:85%;margin-right:auto;background:var(--card,#fff);border:1px solid var(--line,#cfe6e1);color:var(--ink,inherit);border-radius:14px;padding:7px 11px"><div dir="auto" style="white-space:pre-wrap;font-size:15px">${tx("Hi! If something isn't working or you have an idea, message us here.")}</div></div>`;
    const pend=Object.entries(fbPend).filter(([,p])=>p.mid===mid||p.lid===lid).map(([c,p])=>{const pr=parseReport(p.text);return `<div style="max-width:85%;margin-left:auto;background:var(--accent,#0f9d8a);color:#fff;border-radius:14px;padding:7px 11px;margin-top:3px;opacity:.75"><div dir="auto" style="white-space:pre-wrap;font-size:15px">${esc0(pr?pr.desc:p.text)}</div><div style="font-size:10px;text-align:end">${p.failed?`<button data-fretry="${c}" style="all:unset;cursor:pointer;text-decoration:underline">${tx("Not sent. Tap to retry.")}</button>`:tx("Sending...")}</div></div>`}).join("");
  return `<div style="padding-bottom:172px"><div style="display:flex;flex-direction:column;padding:4px 0 0">${bub}</div>${empty}${rcpt}${pend}</div>${box}`};
const rfSheet=()=>{
  const bug=rf.k==="bug";
  const steps=bug?["desc","cat","sev","consent","review"]:["desc","why","review"];
  const st=steps[rf.step]||"desc";
  let body="";
  if(st==="desc")body=`<p class="sub">${tx(bug?"Describe what you expected and what happened instead.":"Describe the feature you'd like to see.")}</p><textarea id="rfdesc" rows="4" maxlength="850" placeholder="${tx(bug?"What happened?":"What would you like?")}">${esc0(rf.desc)}</textarea>`;
  if(st==="why")body=`<p class="sub">${tx("What problem would this solve for your household?")}</p><textarea id="rfwhy" rows="3" maxlength="400" placeholder="${tx("Why would it help? (optional)")}">${esc0(rf.why)}</textarea>`;
  if(st==="cat")body=`<p class="sub">${tx("Where did it happen?")}</p><div class="chips">${CATS.map(([k])=>`<button class="chip ${rf.cat===k?"on":""}" data-rfcat="${k}">${tx(catLab(k))}</button>`).join("")}</div>`;
  if(st==="sev")body=`<p class="sub">${tx("How serious is it?")}</p><div class="chips">${SEVS.map(([k])=>`<button class="chip ${rf.sev===k?"on":""}" data-rfsev="${k}">${tx(sevLab(k))}</button>`).join("")}</div>`;
  if(st==="consent"){const kb=Math.max(1,Math.round(new Blob([rf.logTxt||""]).size/1024));body=`<p class="sub">${tx("The log can contain: app version, Android version, device model, recent app activity and errors, timestamps and network state.")}</p><p class="sub">${tx("It will not contain: housemates' names or emails, chore texts or messages, passwords or login tokens, location or device identifiers.")}</p><p class="sub">${tx("Kept up to 30 days, then deleted. Sending it is optional - you can report the bug without it.")}</p><p class="sub">${tx("Diagnostic log")}: ${kb} KB</p><button class="pri" data-rflog="1">${tx("Attach log and continue")}</button><button class="ghost" data-rflog="0">${tx("Continue without log")}</button>`}
  if(st==="review")body=`<p class="sub">${tx("Review your report")}</p><div style="background:var(--bg);border:1px solid var(--line);border-radius:14px;padding:10px 12px"><b style="font-size:14px">${tx(bug?"Bug report":"Feature suggestion")}</b><div dir="auto" style="white-space:pre-wrap;font-size:15px;margin:6px 0">${esc0(rf.desc)}</div>${rf.cat?`<div class="sub" style="font-size:12px">${tx(catLab(rf.cat))}${rf.sev?" · "+tx(sevLab(rf.sev)):""}</div>`:""}${rf.why?`<div class="sub" dir="auto" style="font-size:12px;white-space:pre-wrap">${esc0(rf.why)}</div>`:""}${bug?`<div class="sub" style="font-size:12px">${rf.log?tx("Diagnostic log attached"):tx("No log attached")}</div>`:""}</div><button class="pri" data-rfsend="1">${tx(bug?"Send bug report":"Send feature suggestion")}</button>`;
  return `<div id="sheet"><div class="panel"><div class="grab"></div><h2 style="margin:6px 0 10px;color:var(--ink)">${tx(bug?"Report a bug":"Suggest a feature")}</h2>${body}<div style="display:flex;gap:8px;margin-top:10px">${rf.step>0?`<button class="ghost" data-rfback="1" style="flex:1">${tx("Back")}</button>`:""}${st!=="review"&&st!=="consent"?`<button class="pri" data-rfnext="1" style="flex:1">${tx("Next")}</button>`:""}<button class="ghost" data-rfcancel="1" style="flex:1">${tx("Cancel")}</button></div></div></div>`};
function viewSettings(){
  const p=people[slug(me)]||{};
  const un=(Object.keys(usernames).find(k=>usernames[k].slug===slug(me)))||"";
  const row=(page,label,value="")=>`<button class="setrow" data-set="${page}"><span>${label}</span><span class="setvalue">${value}<span class="chev">${rtl()?"‹":"›"}</span></span></button>`;
  if(!settingsPage)return `<h1>${tx("Settings")}</h1><div class="setidentity"><b>${bidi(me)}</b>${un?`<span>@${un}</span>`:""}</div>
    <h2 class="setlabel">${tx("ACCOUNT")}</h2><div class="setgroup">${row("password",tx("Change password"))}</div>
    <h2 class="setlabel">${tx("PREFERENCES")}</h2><div class="setgroup">${row("notifications",tx("Notifications"),pushState==="on"?tx("On"):tx("Off"))}${row("language",tx("Language"),LANGS[lang].name)}</div>
    <h2 class="setlabel">${tx("APP")}</h2><div class="setgroup">${row("version",tx("Version & updates"),curBuild?tx("Build {0}",curBuild):"")}${row("appearance",tx("Appearance"),themePref()==="dark"?tx("Dark"):themePref()==="light"?tx("Light"):tx("Automatic"))}${row("feedback",tx("Feedback"),fbList.some(f=>f.uid===(user&&user.uid)&&f.seen===false&&(f.reply||f.ownerReply||fbMsgs.some(m=>m.fid===f.id&&m.from!=="user")))?"\u25CF":"")}${me==="Shloime S."?row("inbox",tx("Feedback inbox"),userChats().filter(g=>chatUnread(g)>0).length?tx("{0} new",userChats().filter(g=>chatUnread(g)>0).length):""):""}</div>
    <button class="setout" id="out">${tx("Sign out")}</button><p style="text-align:center;font-size:13px;color:var(--mute);margin-top:18px">by Little Rocket</p>`;
  const titles={password:tx("Change password"),notifications:tx("Notifications"),language:tx("Language"),version:tx("Version & updates"),test:tx("Test notification"),feedback:tx("Feedback"),inbox:tx("Feedback inbox"),thread:tx("Feedback inbox"),appearance:tx("Appearance")};
  let h=`<button class="setback" id="setback">${rtl()?"›":"‹"} ${settingsPage==="thread"?tx("Feedback inbox"):tx("Settings")}</button><h1>${titles[settingsPage]||tx("Settings")}</h1>`;
  if(settingsPage==="password")h+=`<p class="sub">${tx("Use at least 8 characters for your new password.")}</p>${pwf("pw0",tx("Current password"),"current-password")}${pwf("pw1",tx("New password"),"new-password")}${pwf("pw2",tx("New password again"),"new-password")}<button class="pri" id="pwgo">${tx("Save new password")}</button>${pwMsg?`<p class="sub" id="pwmsg">${pwMsg}</p>`:""}`;
  if(settingsPage==="notifications")h+=`<div class="setgroup"><label class="setrow" for="notiftoggle"><span>${tx("Notifications")}</span><span class="switch"><input type="checkbox" id="notiftoggle" ${pushState==="on"?"checked":""}><span class="slider"></span></span></label><div class="settimes ${pushState==="on"?"":"off"}"><div class="sub">${tx("If your clean day is not done, remind you at:")}</div><div class="chips">${chips(hoursOf(p))}</div></div></div><p class="sub" style="margin:8px 4px 0">${tx("Changes save automatically. You also get a 9:30 morning message on your clean day. No notifications from Friday candle lighting until Shabbat ends.")}</p>`;
  if(settingsPage==="feedback"){const og=userChats().find(g=>g.uid&&g.uid===(user&&user.uid));h+=chatView(og||{key:"",uid:user&&user.uid||"",name:me,docs:[]},false)}
  if(settingsPage==="inbox")h+=fbList.length?`<div class="setgroup">${chatList()}</div>`:`<p class="sub">${tx("No feedback yet.")}</p>`;
  if(settingsPage==="thread"){const g=userChats().find(x=>x.key===openThread);h+=g?chatView(g,true):`<p class="sub">${tx("No feedback yet.")}</p>`}
  if(settingsPage==="version")h+=`<p>${curBuild?tx("Installed: build {0}",curBuild):tx("Version info appears in the Android app.")}</p><button id="chk">${tx("Check for updates")}</button><p class="sub" id="chkmsg">${chkMsg}</p>${updateCard()}<h2 class="setlabel">${tx("Version history")}</h2><div class="setgroup">${CHANGELOG.map(c=>`<div class="setrow" style="cursor:default;align-items:flex-start"><span style="flex:none;font-weight:700;margin-inline-end:10px">${tx("Build {0}",c.b)}</span><span class="sub" style="text-align:start">${lang==="he"?c.he:c.en}</span></div>`).join("")}</div>`;
  if(settingsPage==="appearance"){const c=themePref();h+=`<div class="setgroup">`+[["auto",tx("Automatic (phone setting)")],["light",tx("Light")],["dark",tx("Dark")]].map(([k,n])=>`<button class="setrow" data-theme="${k}"><span>${n}</span><span class="setvalue">${c===k?"&#10003;":""}</span></button>`).join("")+`</div>`}
  if(rf)h+=rfSheet();
  if(settingsPage==="language"){
    const cur=langPref()||"";
    h+=`<div class="setgroup">`+Object.keys(LANGS).map(k=>`<button class="setrow" data-lang="${k}"><span>${LANGS[k].name}</span><span class="setvalue">${cur===k?"&#10003;":""}</span></button>`).join("")+`<button class="setrow" data-lang="auto"><span>${tx("Automatic (phone language)")}</span><span class="setvalue">${cur===""||cur==="auto"?"&#10003;":""}</span></button></div>`;
  }
  return h;
}
const takenSlug=x=>Object.values(usernames).some(u=>u&&u.slug===x);
const allClaimed=()=>NAMES.every(n=>takenSlug(slug(n)));
function viewAuth(){
  if(allClaimed())authMode="signin";
  const pool=NAMES.filter(n=>!takenSlug(slug(n)));
  if(!pool.includes(pickedName))pickedName="";
  let h=`<h1>Clean Rota</h1>`;
  if(!allClaimed())h+=`<div class="row"><button class="${authMode==="signin"?"pri":""}" id="m1" style="flex:1">${tx("Sign in")}</button><button class="${authMode==="new"?"pri":""}" id="m2" style="flex:1">${tx("First time")}</button></div>`;
  h+=`<div class="card">`;
  if(authMode==="new"){
    h+=`<input type="hidden" id="an" value="${pickedName}"><button class="picker" id="pick" type="button"><span>${pickedName||tx("Choose your name")}</span><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></button>`;
    h+=`<input id="au" type="text" placeholder="${tx("Create a username")}" dir="auto" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="20">`;
    h+=`${pwf("ap",tx("Create a password (8+ characters)"),"new-password")}`;
    h+=`${pwf("ap2",tx("Repeat password"),"new-password")}`;
  }else{
    h+=`<input id="au" type="text" dir="auto" placeholder="${tx("Username")}" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false">`;
    h+=`${pwf("ap",tx("Password"),"current-password")}`;
  }
  h+=`<button class="pri" id="go">${authMode==="new"?tx("Create my login"):tx("Sign in")}</button></div>`;
  return h;
}
function openPicker(){
  const pool=NAMES.filter(n=>!takenSlug(slug(n)));
  const old=document.getElementById("sheet");if(old)old.remove();
  const o=document.createElement("div");o.id="sheet";
  const close=()=>o.remove();
  o.onclick=e=>{if(e.target===o)close()};
  o.innerHTML=`<div class="panel"><div class="grab"></div><h2 style="margin:6px 0 10px;color:var(--ink)">${tx("Who are you?")}</h2>`+(pool.length?pool.map(n=>`<button class="nm ${n===pickedName?"on":""}" data-n="${n}"><span>${n}</span>${n===pickedName?"&#10003;":""}</button>`).join(""):`<div class="sub" style="padding:12px 4px">${authMode==="new"?tx("Every name already has a login. Use Sign in."):tx("Nobody has a login yet. Tap First time.")}</div>`)+`<button class="nm" id="shx" style="justify-content:center;color:var(--mute)">${tx("Cancel")}</button></div>`;
  o.querySelectorAll("[data-n]").forEach(b=>b.onclick=()=>{pickedName=b.dataset.n;close();render()});
  o.querySelector("#shx").onclick=close;
  document.body.appendChild(o);
}
const userOk=v=>/^[a-z0-9._-]{3,20}$/i.test(v);
const hasUsername=n=>Object.keys(usernames).some(k=>usernames[k].slug===slug(n));
const userTaken=u=>!!usernames[u.toLowerCase()];
const nameForUser=v=>{
  const x=(v||"").trim().toLowerCase();if(!x)return "";
  const e=usernames[x];
  if(e)return NAMES.find(n=>slug(n)===e.slug)||"";
  return "";
};
async function doAuth(){
  const g=id=>{const e=document.getElementById(id);return e?e.value:""};
  const pw=g("ap");err="";
  if(authMode==="new"){
    const n=g("an"),u=g("au").trim();
    if(!n){err=tx("Choose your name.");render();return}
    if(!userOk(u)){err=tx("Username: 3 to 20 letters, numbers, dot, dash or underscore.");render();return}
    if(NAMES.some(x=>slug(x)===slug(u)||x.toLowerCase()===u.toLowerCase())||userTaken(u)){err=tx("That username is taken. Pick another.");render();return}
    if(pw.length<8){err=tx("Password must be at least 8 characters.");render();return}
    if(pw!==g("ap2")){err=tx("Passwords do not match.");render();return}
    busy=true;
    try{
      const cred=await createUserWithEmailAndPassword(auth,emailFor(n),pw);
      try{const wb=writeBatch(db);wb.set(doc(db,"claims",slug(n)),{name:n,uid:cred.user.uid});wb.set(doc(db,"usernames",u.toLowerCase()),{slug:slug(n),createdAt:Date.now()});wb.set(doc(db,"logins",slug(n)),{username:u.toLowerCase(),uid:cred.user.uid,createdAt:Date.now()});await wb.commit()}
      catch(e){try{await deleteUser(cred.user)}catch(_){}err=tx("That name or username was just taken. Pick another or sign in.");busy=false;render();return}
    }catch(e){
      err=e.code==="auth/email-already-in-use"?tx("This name already has a login. Use Sign in."):tx("Could not create the login: {0}",esc0(e.code||e.message));
    }
  }else{
    const n=nameForUser(g("au"));
    if(!g("au").trim()){err=tx("Enter your username.");render();return}
    if(pw.length<1){err=tx("Enter your password.");render();return}
    busy=true;
    try{
      if(!n)throw {code:"auth/user-not-found"};
      await signInWithEmailAndPassword(auth,emailFor(n),pw);
    }catch(e){
      err=(e.code==="auth/invalid-credential"||e.code==="auth/wrong-password"||e.code==="auth/user-not-found")?tx("Wrong username or password."):tx("Could not sign in: {0}",e.code||e.message);
    }
  }
  busy=false;render();
}
const svg=p=>`<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const ICON={today:`<svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor"><path d="M12 2.6 2.3 11.2c-.6.5-.2 1.5.6 1.5H4.4V20c0 .9.7 1.6 1.6 1.6h3.4v-6h5.2v6H18c.9 0 1.6-.7 1.6-1.6v-7.3h1.5c.8 0 1.2-1 .6-1.5z"/></svg>`,cal:svg('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>'),swaps:svg('<path d="M4 8h14l-3-3M20 16H6l3 3"/>'),set:svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>')};
function fitHome(){
  const h=document.querySelector(".hero.full");if(!h)return;
  h.classList.remove("t1","t2");
  if(h.scrollHeight>h.clientHeight+1){h.classList.add("t1");if(h.scrollHeight>h.clientHeight+1)h.classList.add("t2")}
}
window.addEventListener("resize",()=>fitHome());
function saveLang(){try{if(me)setDoc(doc(db,"people",slug(me)),{lang},{merge:true}).catch(()=>{})}catch(_){}}
function chooseLang(v){localStorage.setItem("lang",v);setLang();saveLang();render()}
let pickLang="";
function langScreen(el){
  const sel=pickLang||detectLang();
  el.innerHTML=`<div style="padding-top:8vh;text-align:center"><div style="font-size:44px">&#127760;</div><h1 style="margin:6px 0 4px">Choose your language</h1><h1 dir="rtl" style="margin:0 0 18px">בחרו שפה</h1><div class="setgroup">`+Object.keys(LANGS).map(k=>`<button class="setrow" data-pl="${k}" style="${k===sel?"background:var(--soft);":""}"><span>${LANGS[k].name}</span><span class="setvalue">${k===sel?"&#10003;":""}</span></button>`).join("")+`</div><button class="pri" id="plgo" style="margin-top:14px">Continue &nbsp;·&nbsp; המשך</button></div>`;
  el.querySelectorAll("[data-pl]").forEach(b=>b.onclick=()=>{pickLang=b.dataset.pl;langScreen(el)});
  el.querySelector("#plgo").onclick=()=>chooseLang(sel);
}
function fitHome0(){}
function render(){
  if(dragging){dirty=true;return}
  const el=document.getElementById("app");
  document.documentElement.classList.remove("home");
  if(!langPref()){document.getElementById("nav").hidden=true;langScreen(el);return}
  if(!authReady){el.innerHTML=SPLASH;return}
  if(hasInst()&&!localStorage.getItem(DEVKEY)){
    document.getElementById("nav").hidden=true;
    const row=(t,d,k)=>`<div class="card"><div class="big" style="font-size:18px">${t}</div><div class="sub">${d}</div><div class="status ${devSt[k]==="ok"?"ok":devSt[k]==="no"?"bad":""}" style="font-size:15px;padding:0;margin:6px 0 0;text-align:start;background:none;min-height:0;border:0">${devSt[k]==="ok"?tx("Allowed"):devSt[k]==="no"?tx("Not allowed yet"):tx("Checking...")}</div></div>`;
    el.innerHTML=`<h1 id="devst">${tx("Allow permissions")}</h1><div class="sub" style="margin-bottom:8px">${tx("Your phone will ask for each one. Tap Allow every time.")}</div>`+row(tx("Notifications"),tx("The 9:30 message, reminders and swaps."),"notif")+row(tx("Run in background"),tx("So reminders arrive on time."),"batt")+row(tx("App updates"),tx("Lets Clean Rota install its own updates."),"inst")+`<button class="pri" id="devgo" ${devBusy?"disabled":""}>${devSt.notif==="ok"&&devSt.batt==="ok"&&devSt.inst==="ok"?tx("Allowed, continue"):tx("Allow")}</button><button id="devskip" style="margin-top:4px">${tx("Continue without allowing")}</button>`;
    el.querySelector("#devgo").onclick=()=>{if(devSt.notif==="ok"&&devSt.batt==="ok"&&devSt.inst==="ok"){localStorage.setItem(DEVKEY,"1");render()}else devRun()};
    el.querySelector("#devskip").onclick=()=>{localStorage.setItem(DEVKEY,"1");render()};
    if(!window.__devInit){window.__devInit=1;devRefresh()}
    return}
  if(!user){
    document.getElementById("nav").hidden=true;
    el.innerHTML=viewAuth()+(err?`<p id="err">${err}</p>`:"");
    const m1=el.querySelector("#m1"),m2=el.querySelector("#m2");if(m1)m1.onclick=()=>{authMode="signin";err="";render()};if(m2)m2.onclick=()=>{authMode="new";err="";render()};
    el.querySelector("#go").onclick=()=>{if(!busy)doAuth()};
    const pk=el.querySelector("#pick");if(pk)pk.onclick=openPicker;
    return}
  if(me&&usernamesLoaded&&navigator.onLine&&!hasUsername(me)&&!sessionStorage.getItem("skipun")){
    document.getElementById("nav").hidden=true;
    el.innerHTML=`<h1>${tx("Welcome, {0}",bidi(me))}</h1><div class="card"><div class="big" style="font-size:20px">${tx("Choose your username")}</div><div class="sub">${tx("From now on you sign in with this username and your password. 3 to 20 letters or numbers.")}</div><input id="un" type="text" dir="auto" placeholder="${tx("Username")}" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="20"><button class="pri" id="ungo">${tx("Save username")}</button><button id="unskip" style="margin-top:8px;background:none;color:var(--mute)">${tx("Not now")}</button></div>`+(err?`<p id="err">${err}</p>`:"");
    el.querySelector("#unskip").onclick=()=>{sessionStorage.setItem("skipun","1");render()};
    el.querySelector("#ungo").onclick=async()=>{
      if(busy)return;const u=el.querySelector("#un").value.trim();err="";
      if(!userOk(u)){err=tx("Username: 3 to 20 letters, numbers, dot, dash or underscore.");render();return}
      if(NAMES.some(x=>slug(x)===slug(u)||x.toLowerCase()===u.toLowerCase())||userTaken(u)){err=tx("That username is taken. Pick another.");render();return}
      busy=true;
      try{const wb=writeBatch(db);wb.set(doc(db,"usernames",u.toLowerCase()),{slug:slug(me),createdAt:Date.now()});wb.set(doc(db,"logins",slug(me)),{username:u.toLowerCase(),uid:user.uid,createdAt:Date.now()});await wb.commit()}
      catch(e){err=e.code==="permission-denied"?tx("Could not save that username (taken, or not allowed yet). Pick another or tap Not now."):tx("Could not save: {0}",e.code||e.message)}
      busy=false;render();
    };
    return}
  if(me&&peopleLoaded&&navigator.onLine&&!hoursOf(people[slug(me)]||{}).length){
    document.getElementById("nav").hidden=true;
    el.innerHTML=`<h1>${tx("Welcome, {0}",bidi(me))}</h1><div class="card"><div class="big" style="font-size:20px">${tx("When should we remind you?")}</div><div class="sub">${tx("If your clean day is not done yet, we send a reminder at each time you pick. Pick one or more.")}</div><div class="chips">${chips(selHours)}</div><button class="pri" id="hrgo" ${selHours.length?"":"disabled"}>${tx("Continue")}</button></div><div class="card sub">${tx("You also get a 9:30 morning message on your clean day. You can change this later in Settings.")}</div>`+(err?`<p id="err">${err}</p>`:"");
    el.querySelectorAll("[data-h]").forEach(b=>b.onclick=()=>{const x=Number(b.dataset.h);selHours=selHours.includes(x)?selHours.filter(v=>v!==x):[...selHours,x].sort();render()});
    el.querySelector("[data-hall]").onclick=()=>{selHours=selHours.length===HOURS.length?[]:[...HOURS];render()};
    el.querySelector("#hrgo").onclick=()=>{if(!selHours.length)return;saveHours(selHours).then(()=>{tab="set";render()}).catch(e=>{err=tx("Could not save: {0}",e.message);render()})};
    return}
  if(me&&peopleLoaded&&navigator.onLine&&!hasInst()&&!localStorage.getItem("setup_"+slug(me))){
    document.getElementById("nav").hidden=true;
    el.innerHTML=`<h1>${tx("Last step")}</h1><div class="card"><div class="big" style="font-size:18px">${tx("Notifications")}</div><div class="sub">${tx("Needed for the 9:30 message, reminders and swaps.")}</div><button class="${pushState==="on"?"":"pri"}" id="push">${pushState==="on"?tx("Notifications are on"):tx("Turn on notifications")}</button></div><button class="pri" id="fin">${tx("Finish")}</button>`+(err?`<p id="err">${err}</p>`:"");
    el.querySelector("#push").onclick=enablePush;
    el.querySelector("#fin").onclick=async()=>{const r=await askBattery(false);if(r&&r.startsWith&&r.startsWith("err"))err=tx("Could not open the phone's battery dialog. You can allow background running later in the phone's app settings.");localStorage.setItem("setup_"+slug(me),"1");tab="today";render()};
    return}
  el.innerHTML=((tab==="set"&&settingsPage==="version")?"":updateCard())+(tab==="today"?viewToday():tab==="cal"?viewCal():tab==="swaps"?viewSwaps():viewSettings())+(err?`<p id="err">${err}</p>`:"");
  document.documentElement.classList.toggle("home",tab==="today");
  fitHome();
  const nav=document.getElementById("nav");nav.hidden=false;
  const n=swaps.filter(s=>s.status==="open"&&s.from!==me&&s.date>=rotaDay()&&!isDone(s.date)).length;
  const navPush=()=>{try{history.pushState({t:tab,s:settingsPage,o:openThread},"")}catch(e){}};
  if(!window.__popHooked){window.__popHooked=true;window.addEventListener("popstate",()=>{const s=history.state||{};tab=s.t||"today";settingsPage=s.s||"";openThread=s.o||"";pwMsg="";err="";note="";fbMenu="";rf=null;render();window.scrollTo(0,0)})}
  nav.innerHTML=[["today",tx("Home")],["cal",tx("Calendar")],["swaps",tx("Swaps")+(n?` (${n})`:"")],["set",tx("Settings")]].map(([k,l])=>`<button class="${tab===k?"on":""}" data-tab="${k}" style="flex:1"><span class="ic">${ICON[k]}</span><span>${l}</span></button>`).join("");
  el.querySelectorAll("[data-swipe]").forEach(d=>{if(!d.dataset.swipe)return;let x0=0,dx=0;d.addEventListener("touchstart",e=>{x0=e.touches[0].clientX;dx=0},{passive:true});d.addEventListener("touchmove",e=>{dx=e.touches[0].clientX-x0;d.style.transition="none";d.style.transform=`translateX(${dx}px)`;d.style.opacity=String(Math.max(.3,1-Math.abs(dx)/160))},{passive:true});d.addEventListener("touchend",()=>{if(Math.abs(dx)>80){if(d.dataset.swipe==="note")note="";if(d.dataset.swipe==="upd")updateAvail=false;render()}else{d.style.transition="transform .15s,opacity .15s";d.style.transform="";d.style.opacity=""}})});
  nav.querySelectorAll("button").forEach(b=>b.onclick=()=>{tab=b.dataset.tab;settingsPage="";pwMsg="";err="";note="";navPush();render()});
  if(chatScroll){if(fbLoaded)chatScroll=false;setTimeout(()=>window.scrollTo(0,document.documentElement.scrollHeight),30)}
  const q=s=>el.querySelector(s),t=rotaDay();
  if(q("#slide")){
    const SIDE=rtl()?"right":"left";const tr=q("#slide"),th=q("#thumb");if(rtl())th.style.left="auto";let sx=0,sy=0,max=0,t0=0;
    const end=ok=>{dragging=false;if(ok){th.style[SIDE]=max+"px";tr.classList.add("full");markDone(t).then(()=>toast(t)).catch(e=>{err=tx("Could not save: {0}",e.message);dirty=false;render()})}else{th.style.transition=SIDE+" .2s";th.style[SIDE]="0px";setTimeout(()=>{th.style.transition="";if(dirty){dirty=false;render()}},220)}};
    th.addEventListener("pointerdown",e=>{dragging=true;sx=e.clientX;sy=e.clientY;t0=Date.now();max=tr.clientWidth-th.clientWidth-8;try{th.setPointerCapture(e.pointerId)}catch(_){}});
    th.addEventListener("pointermove",e=>{if(!dragging)return;if(Math.abs(e.clientY-sy)>40){end(false);return}const dx=rtl()?sx-e.clientX:e.clientX-sx;th.style[SIDE]=Math.max(0,Math.min(max,dx))+"px"});
    th.addEventListener("pointerup",e=>{if(dragging)end(parseFloat(th.style[SIDE]||0)>=max*0.95&&Date.now()-t0>=400)});
    th.addEventListener("pointercancel",()=>{if(dragging)end(false)});
  }
  if(q("#undo"))q("#undo").onclick=()=>undo(t);
  if(q("#swap"))q("#swap").onclick=()=>{tab="swaps";render()};
  if(q("#swm")){q("#swm").oninput=e=>{swapMsg=e.target.value};try{q("#swm").focus()}catch(_){}}
  el.querySelectorAll("[data-demo]").forEach(b=>b.onclick=()=>{demoVote=Number(b.dataset.demo)===demoVote?0:Number(b.dataset.demo);render()});
  el.querySelectorAll("[data-rate]").forEach(b=>b.onclick=()=>{voteRating(b.dataset.day,Number(b.dataset.rate)).catch(e=>{err=tx("Could not save your vote: {0}",e.message);render()})});
  el.querySelectorAll("[data-open]").forEach(b=>b.onclick=()=>{swapOpen=b.dataset.open;swapMsg="";render()});
  el.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>{swapOpen="";swapMsg="";render()});
  el.querySelectorAll("[data-ask]").forEach(b=>b.onclick=()=>{b.disabled=true;requestSwap(b.dataset.ask,swapMsg).then(()=>{swapMsg="";swapOpen="";note=tx("Requested. The others can see it and get a notification.");render()}).catch(e=>{err=tx("Could not post: {0}",e.message);render()})});
  if(q("#tdy"))q("#tdy").onclick=()=>{viewMonth=todayStr().slice(0,7);render();window.scrollTo(0,0)};
  el.querySelectorAll("[data-cal]").forEach(c=>c.onclick=()=>{calSel=calSel===c.dataset.cal?"":c.dataset.cal;render()});
  if(q("#pm"))q("#pm").onclick=()=>{const [y,m]=viewMonth.split("-").map(Number);viewMonth=m===1?`${y-1}-12`:`${y}-${String(m-1).padStart(2,"0")}`;render()};
  if(q("#nm"))q("#nm").onclick=()=>{const [y,m]=viewMonth.split("-").map(Number);viewMonth=m===12?`${y+1}-01`:`${y}-${String(m+1).padStart(2,"0")}`;render()};
  el.querySelectorAll("[data-accept]").forEach(b=>b.onclick=()=>acceptSwap(swaps.find(s=>s.id===b.dataset.accept)));
  el.querySelectorAll("[data-cancel]").forEach(b=>b.onclick=()=>cancelSwap(swaps.find(s=>s.id===b.dataset.cancel)));
  if(q("#notiftoggle"))q("#notiftoggle").onchange=e=>{const t=e.target;if(t.dataset.busy)return;t.dataset.busy="1";(t.checked?enablePush():disablePush()).finally(()=>{delete t.dataset.busy})};
  if(q("#push"))q("#push").onclick=enablePush;
  if(q("#upd"))q("#upd").onclick=doUpdate;
  el.querySelectorAll("[data-fk]").forEach(b=>b.onclick=()=>{fbKind=b.dataset.fk;saveDraft();render()});
  el.querySelectorAll("[data-fid]").forEach(t=>t.oninput=()=>{fbDraft[t.dataset.fid]=t.value});
  el.querySelectorAll("[data-fmenu]").forEach(b=>b.onclick=()=>{fbMenu=fbMenu===b.dataset.fmenu?"":b.dataset.fmenu;render()});
  el.querySelectorAll("[data-fshotx2]").forEach(b=>b.onclick=()=>{fbChatShot="";render()});
  el.querySelectorAll("[data-flogs]").forEach(b=>b.onclick=()=>{fbLogs=!fbLogs;saveDraft();render()});
  el.querySelectorAll("[data-fseen]").forEach(b=>b.onclick=async()=>{const f=fbList.find(x=>x.id===b.dataset.fseen);if(!f)return;fbMenu="";try{if(me==="Shloime S."){await updateDoc(doc(db,"feedback",f.id),{ownerSeen:false,ownerSeenAt:0});settingsPage="inbox";openThread=""}else{await updateDoc(doc(db,"feedback",f.id),{seen:false})}}catch(e){err=tx("Could not save: {0}",e.code||e.message);render()}});
  el.querySelectorAll("[data-fsend]").forEach(b=>b.onclick=()=>{const id=b.dataset.fsend,mid=id||"new",txt=(fbDraft[mid]||"").trim();if(!txt&&!fbChatShot)return;if(id&&!fbList.find(x=>x.id===id))return;b.disabled=true;doSend(mid,id,{text:txt,shot:fbChatShot})});
  el.querySelectorAll("[data-fretry]").forEach(b=>b.onclick=()=>{const p=fbPend[b.dataset.fretry];if(!p)return;delete fbPend[b.dataset.fretry];doSend(p.mid,p.lid,{text:p.text,shot:p.shot,kind:p.kind,logs:p.logs})});
  el.querySelectorAll("[data-rf]").forEach(b=>b.onclick=()=>{rf={k:b.dataset.rf,step:0,desc:"",cat:"",sev:"",why:"",log:true,logTxt:""};render()});
  el.querySelectorAll("[data-rfcancel]").forEach(b=>b.onclick=()=>{rf=null;render()});
  el.querySelectorAll("[data-rfback]").forEach(b=>b.onclick=()=>{if(rf&&rf.step>0)rf.step--;render()});
  el.querySelectorAll("[data-rfnext]").forEach(b=>b.onclick=()=>{if(!rf)return;const steps=rf.k==="bug"?["desc","cat","sev","consent","review"]:["desc","why","review"];if(rf.step===0&&!rf.desc.trim())return;if(rf.step<steps.length-1){rf.step++;if(rf.k==="bug"&&steps[rf.step]==="consent")rf.logTxt=diagLog()}render()});
  el.querySelectorAll("[data-rfcat]").forEach(b=>b.onclick=()=>{if(rf)rf.cat=rf.cat===b.dataset.rfcat?"":b.dataset.rfcat;render()});
  el.querySelectorAll("[data-rfsev]").forEach(b=>b.onclick=()=>{if(rf)rf.sev=rf.sev===b.dataset.rfsev?"":b.dataset.rfsev;render()});
  el.querySelectorAll("[data-rflog]").forEach(b=>b.onclick=()=>{if(rf){rf.log=b.dataset.rflog==="1";rf.step=4}render()});
  el.querySelectorAll("[data-rfsend]").forEach(b=>b.onclick=()=>{if(!rf||!rf.desc.trim())return;const hdr="#R#"+encodeURIComponent(JSON.stringify({k:rf.k==="feature"?"f":"b",c:rf.cat,s:rf.sev,w:rf.why}))+"\n";const logs=rf.k==="bug"&&rf.log?diagLog():"";const p={text:(hdr+rf.desc.trim()).slice(0,1000),kind:rf.k==="feature"?"feature":"bug",logs};rf=null;doSend("new","",p)});
  el.querySelectorAll("[data-fst]").forEach(b=>b.onclick=async()=>{const parts=b.dataset.fst.split("|"),fid=parts[0],stk=parts[1];const f=fbList.find(x=>x.id===fid);if(!f||me!=="Shloime S.")return;b.disabled=true;try{await addDoc(collection(db,"fbmsgs"),{fid,uid:f.uid,from:"team",text:"#S#"+stk,at:serverTimestamp()});chatScroll=true}catch(e){err=tx("Could not save: {0}",e.code||e.message)}render()});
  if(q("#rfdesc"))q("#rfdesc").oninput=e=>{if(rf)rf.desc=e.target.value};
  if(q("#rfwhy"))q("#rfwhy").oninput=e=>{if(rf)rf.why=e.target.value};
  el.querySelectorAll("[data-shot]").forEach(b=>b.onclick=()=>{const f=fbList.find(x=>x.id===b.dataset.shot);if(!f||typeof f.shot!=="string"||!f.shot.startsWith("data:image/jpeg;base64,"))return;const o=document.createElement("div");o.style.cssText="position:fixed;inset:0;z-index:99;background:rgba(0,0,0,.92);overflow:auto;-webkit-overflow-scrolling:touch";const im=document.createElement("img");im.src=f.shot;im.style.cssText="width:100%;height:auto;display:block";o.appendChild(im);o.onclick=()=>o.remove();document.body.appendChild(o)});
  if(q("#fblogs"))q("#fblogs").onchange=e=>{fbLogs=e.target.checked;saveDraft()};
  if(q("#fbfile"))q("#fbfile").onclick=()=>{picking=true;saveDraft(true);console.log("fb: opening picker")};
  if(q("#fbshotx"))q("#fbshotx").onclick=()=>{fbShot="";saveShot();render()};
  if(q("#fbchatfile"))q("#fbchatfile").onchange=async e=>{const file=e.target.files&&e.target.files[0];if(!file)return;
    try{let bmp;
      try{bmp=await createImageBitmap(file,{resizeWidth:1000,resizeQuality:"medium"})}catch(e1){const url=await new Promise((ok,no)=>{const fr=new FileReader();fr.onload=()=>ok(fr.result);fr.onerror=no;fr.readAsDataURL(file)});bmp=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=url})}
      const bw=bmp.width||bmp.naturalWidth,bh=bmp.height||bmp.naturalHeight,w=Math.min(1000,bw),sc=w/bw,c=document.createElement("canvas");c.width=w;c.height=Math.round(bh*sc);c.getContext("2d").drawImage(bmp,0,0,c.width,c.height);if(bmp.close)bmp.close();
      let qv=0.7,d=c.toDataURL("image/jpeg",qv);while(d.length>400000&&qv>0.2){qv-=0.15;d=c.toDataURL("image/jpeg",qv)}
      if(d.length>450000){err=tx("That image is too large.")}else fbChatShot=d;
    }catch(er){err=tx("Could not read that image.")}render()};
  if(q("#fbfile"))q("#fbfile").onchange=async e=>{const file=e.target.files&&e.target.files[0];picking=false;if(!file){console.log("fb: picker closed with no file");return}
    console.log("fb: picker returned",file.name||"?",file.type||"?",file.size+"B");
    try{saveDraft();let bmp;
      try{bmp=await createImageBitmap(file,{resizeWidth:1000,resizeQuality:"medium"});console.log("fb: decoded with createImageBitmap")}catch(e1){console.log("fb: createImageBitmap failed, using FileReader fallback:",String(e1&&e1.message||e1));const url=await new Promise((ok,no)=>{const fr=new FileReader();fr.onload=()=>ok(fr.result);fr.onerror=no;fr.readAsDataURL(file)});bmp=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=url})}
      const bw=bmp.width||bmp.naturalWidth,bh=bmp.height||bmp.naturalHeight,w=Math.min(1000,bw),sc=w/bw,c=document.createElement("canvas");c.width=w;c.height=Math.round(bh*sc);c.getContext("2d").drawImage(bmp,0,0,c.width,c.height);if(bmp.close)bmp.close();
      let qv=0.7,d=c.toDataURL("image/jpeg",qv);while(d.length>400000&&qv>0.2){qv-=0.15;d=c.toDataURL("image/jpeg",qv)}
      console.log("fb: resized to",c.width+"x"+c.height,"dataURL",d.length,"chars");
      if(d.length>450000){fbMsg=tx("That image is too large.")}else{fbShot=d;fbMsg="";saveShot()}saveDraft();
    }catch(er){console.warn("fb: image read failed",String(er&&er.message||er));fbMsg=tx("Could not read that image.")}render()};
  if(q("#fbt"))q("#fbt").oninput=e=>{fbText=e.target.value;saveDraft()};
  if(q("#fbgo"))q("#fbgo").onclick=async()=>{
    const txt=(fbText||"").trim();if(!txt){fbMsg=tx("Write something first.");render();return}
    fbBusy=true;fbMsg="";render();
    try{const body={uid:user.uid,kind:fbKind,text:txt.slice(0,1000),createdAt:serverTimestamp(),build:curBuild||0,name:me};
      if(fbShot)body.shot=fbShot;
      if(fbLogs){const hdr="build "+(curBuild||0)+" | "+navigator.userAgent+" | "+new Date().toISOString()+"\n";body.logs=(hdr+window.__logs.join("\n")).slice(-18000)}
      await addDoc(collection(db,"feedback"),body);fbText="";fbShot="";fbLogs=true;try{localStorage.removeItem("cr_fbdraft");localStorage.removeItem("cr_fbshot")}catch(e){}fbMsg=tx("Thank you for your feedback! We received it and passed it to the team. A reply will follow shortly.")}
    catch(e){fbMsg=tx("Could not send. Try again.")}
    fbBusy=false;render();
  };
  if(q("#chk"))q("#chk").onclick=()=>checkUpdate(true);
  el.querySelectorAll("[data-set]").forEach(b=>b.onclick=()=>{settingsPage=b.dataset.set;pwMsg="";err="";if(b.dataset.set==="feedback"){chatScroll=true;markMineSeen()}navPush();render();window.scrollTo(0,0)});
  el.querySelectorAll("[data-chat]").forEach(b=>b.onclick=()=>{openThread=b.dataset.chat;settingsPage="thread";markUserSeen(openThread);chatScroll=true;navPush();render()});
  if(q("#setback"))q("#setback").onclick=()=>{if(history.state){history.back();return}settingsPage=settingsPage==="thread"?"inbox":"";openThread="";pwMsg="";err="";render();window.scrollTo(0,0)};
  if(q("#pwopen"))q("#pwopen").onclick=()=>{pwOpen=true;pwMsg="";render()};
  if(q("#pwcancel"))q("#pwcancel").onclick=()=>{pwOpen=false;pwMsg="";render()};
  if(q("#pwgo"))q("#pwgo").onclick=async()=>{
    const v=id=>q("#"+id).value;const a0=v("pw0"),a1=v("pw1"),a2=v("pw2");
    if(!a0){pwMsg=tx("Enter your current password.");render();return}
    if(a1.length<8){pwMsg=tx("New password must be at least 8 characters.");render();return}
    if(a1!==a2){pwMsg=tx("The new passwords do not match.");render();return}
    if(a1===a0){pwMsg=tx("The new password is the same as the current one.");render();return}
    pwMsg=tx("Saving...");render();
    try{
      const u=auth.currentUser;
      await reauthenticateWithCredential(u,EmailAuthProvider.credential(u.email,a0));
      await updatePassword(u,a1);
      pwOpen=false;pwMsg=tx("Password changed. Use the new one next time you sign in.")
    }catch(e){
      pwMsg=(e.code==="auth/invalid-credential"||e.code==="auth/wrong-password")?tx("Current password is wrong."):e.code==="auth/too-many-requests"?tx("Too many tries. Wait a few minutes."):tx("Could not change it: {0}",e.code||e.message);
    }
    render();
  };
  if(q("#out"))q("#out").onclick=()=>{try{localStorage.removeItem("lastUser")}catch(_){ }signOut(auth)};
  el.querySelectorAll("[data-theme]").forEach(b=>b.onclick=()=>{localStorage.setItem("theme",b.dataset.theme);applyTheme();render()});
  el.querySelectorAll("[data-lang]").forEach(b=>b.onclick=()=>{chooseLang(b.dataset.lang)});
  const togg=arr=>{if(!arr.length){err=tx("Keep at least one time.");render();return}err="";saveHours(arr)};
  el.querySelectorAll(".chips [data-h]").forEach(b=>b.onclick=()=>{const cur=hoursOf(people[slug(me)]||{}),x=Number(b.dataset.h);togg(cur.includes(x)?cur.filter(v=>v!==x):[...cur,x].sort())});
  el.querySelectorAll(".chips [data-hall]").forEach(b=>b.onclick=()=>{const cur=hoursOf(people[slug(me)]||{});togg(cur.length===HOURS.length?[HOURS[2]]:HOURS)});
}

if("serviceWorker" in navigator&&!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform()))navigator.serviceWorker.register("sw.js").catch(()=>{});
onSnapshot(collection(db,"usernames"),s=>{usernames={};s.forEach(d=>usernames[d.id]=d.data());usernamesLoaded=true;renderSoon()},()=>{});
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&hasInst()&&!localStorage.getItem(DEVKEY))setTimeout(devRefresh,400)});
let rq=0;const renderSoon=()=>{if(rq)return;const ae=document.activeElement;if(ae&&ae.classList&&ae.classList.contains("fbr")){setTimeout(renderSoon,1500);return}rq=requestAnimationFrame(()=>{rq=0;render()})};
let unsubs=[];
let hiddenAt=0;
document.addEventListener("visibilitychange",()=>{if(document.hidden){hiddenAt=Date.now();if(picking)console.log("fb: app hidden while picker open");else{tab="today";err="";note=""}}else if(user){if(picking){picking=false;tab="set";settingsPage="feedback";console.log("fb: visible again after picker, staying on the feedback form")}if(updState==="perm"){const B=nat();if(B&&B.installStatus)B.installStatus().then(r=>{if(r&&r.allowed){console.log("update: permission granted, continuing");doUpdate()}}).catch(()=>{})}render();if(window.__instUpd)setTimeout(window.__instUpd,400);pollTap()}});
window.addEventListener("pagehide",()=>{if(!picking)tab="today"});
setTimeout(()=>checkUpdate(false),2000);
setTimeout(()=>{if(me)reportApp()},6000);
let sessUid=null;
function clearSession(){unsubs.forEach(f=>f());unsubs=[];sessUid=null;user=null;me="";authReady=true;days={};swaps=[];people={};fbList=[];fbMsgs=[];peopleLoaded=false;daysLoaded=false;daysNet=false}
const loadCache=()=>{try{const cd=JSON.parse(localStorage.getItem("cr_days")||"null");if(cd&&Object.keys(cd).length){days=cd;daysLoaded=true}}catch(e){}
  try{const cs=JSON.parse(localStorage.getItem("cr_swaps")||"null");if(cs&&cs.length)swaps=cs}catch(e){}
  try{const cp=JSON.parse(localStorage.getItem("cr_profiles")||"null");if(cp&&Object.keys(cp).length)profiles=cp}catch(e){}
  try{const cm=JSON.parse(localStorage.getItem("cr_me_"+slug(me))||"null");if(cm){people[slug(me)]=cm;peopleLoaded=true}}catch(e){}};
function startSession(u){
  unsubs.forEach(f=>f());unsubs=[];tab="today";if(fbResume){fbResume=false;tab="set";settingsPage="feedback";console.log("fb: resumed feedback form after restart")}user=u;try{const c=JSON.parse(localStorage.getItem("cr_fb2_"+u.uid)||"null");if(c){fbList=c.l||[];fbMsgs=c.m||[]}}catch(e){}me=nameFromEmail(u.email);sessUid=u.uid;authReady=true;days={};swaps=[];people={};peopleLoaded=false;daysLoaded=false;daysNet=false;loadCache();setTimeout(()=>{if(!daysNet){daysLoaded=true;renderSoon()}},5000);
  render();saveLang();setTimeout(pollTap,1000);setTimeout(pollTap,3500);
  if(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform()){hookFg();if(pushState!=="on"&&localStorage.getItem("pushOn")!=="0")setTimeout(enablePush,1500)}
  // A new sign-up creates its name claim a moment after the login. Listeners started before the claim
  // exists are refused and stay dead, so retry until they work.
  let alive=true;unsubs.push(()=>{alive=false});
  const listen=(col,cb)=>{
    const go=()=>{
      if(!alive)return;
      let un=()=>{};
      un=onSnapshot(collection(db,col),cb,e=>{un();if(alive)setTimeout(go,1500)});
      unsubs.push(()=>un());
    };
    go();
  };
  listen("days",s=>{if(!(s.metadata&&s.metadata.fromCache)){daysLoaded=true;daysNet=true}else if(s.size>0)daysLoaded=true;days={};tmark("days",s.metadata&&s.metadata.fromCache?" (saved copy)":" (network)");s.forEach(d=>days[d.id]=d.data());try{localStorage.setItem("cr_days",JSON.stringify(days))}catch(e){}renderSoon()});
  listen("swaps",s=>{swaps=s.docs.map(d=>({id:d.id,...d.data()}));try{localStorage.setItem("cr_swaps",JSON.stringify(swaps))}catch(e){}renderSoon()});
  {const go=()=>{if(!alive)return;let un=()=>{};const ref=me==="Shloime S."?collection(db,"feedback"):query(collection(db,"feedback"),where("uid","==",u.uid));
    un=onSnapshot(ref,s=>{fbList=s.docs.map(d=>({id:d.id,...d.data()}));fbLdF=true;fbLoaded=fbLdF&&fbLdM;if(settingsPage==="thread"&&tab==="set")markUserSeen(openThread);try{localStorage.setItem("cr_fb2_"+u.uid,JSON.stringify({l:fbList.map(x=>({...x,shot:undefined,logs:undefined})),m:fbMsgs.map(x=>({...x,shot:undefined,logs:undefined}))}))}catch(e){}renderSoon()},e=>{un();if(alive)setTimeout(go,3000)});unsubs.push(()=>un())};go()}
  {const go=()=>{if(!alive)return;let un=()=>{};const ref=me==="Shloime S."?collection(db,"fbmsgs"):query(collection(db,"fbmsgs"),where("uid","==",u.uid));
    un=onSnapshot(ref,s=>{fbMsgs=s.docs.map(d=>({id:d.id,...d.data()}));fbLdM=true;fbLoaded=fbLdF&&fbLdM;if(settingsPage==="thread"&&tab==="set")markUserSeen(openThread);try{localStorage.setItem("cr_fb2_"+u.uid,JSON.stringify({l:fbList.map(x=>({...x,shot:undefined,logs:undefined})),m:fbMsgs.map(x=>({...x,shot:undefined,logs:undefined}))}))}catch(e){}renderSoon()},e=>{un();if(alive)setTimeout(go,3000)});unsubs.push(()=>un())};go()}
  listen("profiles",s=>{profiles={};s.forEach(d=>profiles[d.id]=d.data());try{localStorage.setItem("cr_profiles",JSON.stringify(profiles))}catch(e){}renderSoon()});
  const listenDoc=(id,cb)=>{
    const go=()=>{
      if(!alive)return;
      let un=()=>{};
      un=onSnapshot(doc(db,id),cb,e=>{un();if(alive)setTimeout(go,1500)});
      unsubs.push(()=>un());
    };
    go();
  };
  listenDoc("people/"+slug(me),d=>{people={};if(d.exists())people[d.id]=d.data();peopleLoaded=true;try{localStorage.setItem("cr_me_"+slug(me),JSON.stringify(people[slug(me)]||{}))}catch(e){}tmark("people",d.metadata&&d.metadata.fromCache?" (saved copy)":" (network)");renderSoon()});
}
// Firebase only reports the saved login after a network check, which can take very long on a slow
// or filtered connection. Show the app at once from the last known login; the real result corrects it.
try{
  const isFld=a=>a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName||"");
  const kbNav=h=>{const nv=document.getElementById("nav");if(nv)nv.style.visibility=h?"hidden":"";document.body.classList.toggle("kb",h)};
  document.addEventListener("focusin",e=>{if(isFld(e.target))kbNav(true)});
  document.addEventListener("focusout",()=>{setTimeout(()=>{if(!isFld(document.activeElement))kbNav(false)},80)});
  if(window.visualViewport){const vv=window.visualViewport;let kbBase=vv.height;
    vv.addEventListener("resize",()=>{if(!isFld(document.activeElement)&&vv.height>kbBase*0.9)kbBase=vv.height;
      if(vv.height<kbBase*0.75)kbNav(true);else if(vv.height>kbBase*0.9&&!isFld(document.activeElement))kbNav(false)})}
}catch(_){}
try{const c=JSON.parse(localStorage.getItem("lastUser")||"null");if(c&&c.email&&c.uid){tmark("shown from saved login");startSession({email:c.email,uid:c.uid})}}catch(_){}
onAuthStateChanged(auth,u=>{
  tmark("login confirmed");
  if(u){
    try{localStorage.setItem("lastUser",JSON.stringify({email:u.email,uid:u.uid}))}catch(_){}
    if(sessUid===u.uid){user=u;authReady=true;return}
    startSession(u);
  }else{
    let c=null;try{c=JSON.parse(localStorage.getItem("lastUser")||"null")}catch(_){}
    if(!navigator.onLine&&c&&c.uid&&sessUid===c.uid){console.log("offline: keeping the saved-login session, rendering from cache");authReady=true;render();return}
    try{localStorage.removeItem("lastUser")}catch(_){}
    clearSession();render();
  }
});
window.__boot=1;try{sessionStorage.removeItem("rr")}catch(_){}

{let lastKey="";setInterval(()=>{const n=new Date(),key=markOpen()+":"+(markOpen()?"":n.getMinutes());if(key!==lastKey){lastKey=key;if(tab==="today"&&!dragging)render()}},20000)}

// CI retry: previous run failed on a transient Maven fetch, no code change.
