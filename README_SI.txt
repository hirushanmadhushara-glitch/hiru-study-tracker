HIRU STUDY TRACKER — Cloud/PWA starter project

ඔබ ඉල්ලූ අංග:
- Android phone එකේ install කළ හැකි PWA (Add to Home screen)
- HP Laptop එකේ website එකක් ලෙස භාවිතය
- Email + password account login
- Supabase cloud database එකට දත්ත save වීම; එකම account එකෙන් devices දෙකේම login වීම
- Daily / Weekly / Monthly graphs
- Biology, Chemistry, Physics වෙන වෙනම track කිරීම
- Daily / Weekly targets
- සම්පූර්ණ history, subject/date filters, delete

වැදගත්: මෙම ZIP එක deploy-ready source project එකකි. තවම live website එකක් නොවේ. Cloud sync සහ login ක්‍රියාත්මක කිරීමට ඔබගේම Supabase project එකක් සහ hosting එකක් සකස් කළ යුතුයි. මට ඔබ වෙනුවෙන් account එකක් හෝ hosting project එකක් ඔබගේ අවසර/credentials නැතිව නිර්මාණය කළ නොහැක.

A. Supabase database/auth setup
1. https://supabase.com වෙත ගොස් account එකක් සාදා New project තෝරන්න.
2. Project එක සෑදූ පසු Project Settings → API වෙත යන්න.
3. Project URL සහ anon/public key copy කරගන්න.
4. SQL Editor එකට ගොස් මේ ZIP එකේ supabase_schema.sql file එකේ සියලුම SQL code paste කර Run කරන්න.
5. Authentication → Providers → Email සක්‍රිය බව තහවුරු කරන්න.

B. App එක configure කිරීම
1. app.js file එක open කරන්න.
2. මුල ඇති YOUR_SUPABASE_URL සහ YOUR_SUPABASE_ANON_KEY වෙනුවට ඔබගේ Project URL සහ anon/public key දමන්න.
3. Service role key එක කිසිවිටෙක browser app එකට දාන්න එපා. anon/public key පමණක් භාවිත කරන්න.

C. Website එක publish කිරීම
1. https://app.netlify.com/ හෝ https://vercel.com/ හි account එකක් සාදන්න.
2. මෙම folder එකේ files upload/deploy කරන්න (Git repository එකක් හරහා deploy කිරීම වඩා හොඳයි).
3. HTTPS live URL එක ලැබුණු පසු එය phone සහ laptop දෙකෙන්ම open කරන්න.

D. Android එකට install කිරීම
1. Chrome වලින් live website එක open කරන්න.
2. Chrome menu (⋮) → Install app හෝ Add to Home screen තෝරන්න.
3. Home screen එකේ app icon එකක් ලෙස ලැබේ.

E. Login & sync
- Phone සහ laptop දෙකේම එකම email/password account එකෙන් login වන්න.
- Study session එක Finish & Save කළ පසු cloud එකට save වේ.
- වෙනත් device එකෙන් Refresh කළ විට ඒවා දිස් වේ.

Security:
- Password එක app එකේ හෝ database table එකක plain text ලෙස ගබඩා නොවේ; Supabase Auth හසුරුවයි.
- Database Row Level Security policies නිසා login වූ user කෙනෙකුට තමන්ගේ දත්ත පමණක් පෙනේ.
- Supabase URL + anon key public frontend config එකක් වුවත් service_role key එක රහසිගතව තබන්න.
- Production deploy කිරීමට පෙර email confirmation සහ password recovery settings පරීක්ෂා කරන්න.

දැනට පවතින සීමාව:
- Timer එක browser tab එක close කළහොත් අතරමග session එක අහිමි විය හැක. Save කර අවසන් කළ sessions cloud එකේ පවතී.
- Charts සඳහා Chart.js CDN සහ Supabase JS CDN load විය යුතු නිසා පළමු වරට internet අවශ්‍යයි.
