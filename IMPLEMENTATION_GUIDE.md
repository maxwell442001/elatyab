# خطوات تطبيق نظام اللعبات اليومية

## الخطوة 1️⃣: تنفيذ كود SQL

تشغيل محتوى ملف `sql/daily_games.sql` بالكامل في Supabase SQL Editor:

```
https://supabase.com/dashboard → SQL Editor → Paste all code → RUN
```

### ⚠️ ملاحظات مهمة:
- الكود سيتحقق تلقائياً من وجود جدول `wallet` ويضيف الأعمدة المفقودة
- إذا حدث خطأ على جدول `daily_game_plays` (موجود مسبقاً)، شغّل هذا فقط:

```sql
DROP TABLE IF EXISTS points_transactions CASCADE;
DROP TABLE IF EXISTS daily_game_plays CASCADE;
DROP FUNCTION IF EXISTS can_play_daily_game CASCADE;
DROP FUNCTION IF EXISTS record_game_play CASCADE;
DROP FUNCTION IF EXISTS get_user_game_stats CASCADE;
```

ثم شغّل الملف كاملاً من جديد.

---

## الخطوة 2️⃣: تحديث Buzzer.tsx لاستخدام الخدمة الجديدة

استبدل في `handleGameEnd` في [components/Buzzer.tsx](components/Buzzer.tsx):

```typescript
// ❌ قبل - استخدام walletService:
const res = await walletService.addPoints(
  currentUser.id,
  DAILY_REWARD_PTS,
  'Fruit Catcher Game Daily Reward'
);

// ✅ بعد - استخدام gamePlayService:
import { gamePlayService } from '../src/supabase/game-play-service';

const res = await gamePlayService.recordGamePlay(
  currentUser.id,
  'fruit_catcher',
  DAILY_REWARD_PTS
);

if (res.success) {
  // الآن res.totalBalance يحتوي على الرصيد الجديد
  console.log('الرصيد الجديد:', res.totalBalance);
}
```

---

## الخطوة 3️⃣: عرض النقاط في صفحة الملف الشخصي

في صفحة Profile أو Wallet، أضف هذا:

```typescript
import { gamePlayService } from '../src/supabase/game-play-service';

const [gameStats, setGameStats] = useState(null);

useEffect(() => {
  if (user?.id) {
    gamePlayService.getUserGameStats(user.id).then(stats => {
      setGameStats(stats);
    });
  }
}, [user]);

// عرض الإحصائيات:
{gameStats && (
  <div>
    <p>إجمالي اللعبات: {gameStats.totalGamesPlayed}</p>
    <p>نقاط اللعب: {gameStats.totalGamePoints}</p>
    <p>اللعبات هذا الأسبوع: {gameStats.gamesThisWeek}</p>
    <p>الرصيد الحالي: {gameStats.currentTotalBalance} 💰</p>
  </div>
)}
```

---

## الخطوة 4️⃣: تحديث عداد النقاط أعلى الشاشة

بدلاً من `localStorage`، استخدم البيانات من Supabase:

```typescript
// في AppContext أو الصفحة الرئيسية
const [totalPoints, setTotalPoints] = useState(0);

const refreshWallet = async () => {
  if (user?.id) {
    const stats = await gamePlayService.getUserGameStats(user.id);
    if (stats) {
      setTotalPoints(stats.currentTotalBalance);
    }
  }
};

// بعد اللعب مباشرة:
const res = await gamePlayService.recordGamePlay(...);
if (res.success) {
  setTotalPoints(res.totalBalance); // تحديث فوري
  await refreshWallet(); // تحديث من الخادم
}
```

---

## 📊 هيكل البيانات النهائي

### جدول `daily_game_plays`
```
id              → معرف اللعبة
user_id         → معرف المستخدم
game_type       → نوع اللعبة (fruit_catcher, maze, إلخ)
played_date     → تاريخ اللعب (YYYY-MM-DD)
points_earned   → النقاط المكتسبة
created_at      → وقت التسجيل
```

### جدول `points_transactions`
```
id              → معرف المعاملة
user_id         → معرف المستخدم
game_play_id    → ربط مع اللعبة
points          → عدد النقاط
transaction_type → نوع المعاملة (game_reward, purchase, refund)
created_at      → وقت المعاملة
```

### جدول `wallet`
```
user_id         → معرف المستخدم
total_points    → إجمالي النقاط ✨ (تحديث تلقائي)
updated_at      → آخر تحديث
```

---

## 🔧 الدوال المتاحة

| الدالة | الاستخدام |
|-------|----------|
| `recordGamePlay()` | ✅ **الأهم** - تسجيل اللعبة وإضافة النقاط مع الرصيد الجديد |
| `canPlayToday()` | التحقق من إمكانية اللعب اليوم |
| `getUserGameStats()` | الحصول على إحصائيات كاملة للمستخدم |
| `getGameHistory()` | سجل اللعبات السابقة |
| `getGamePoints()` | إجمالي نقاط اللعب |
| `getGamePlayToday()` | لعبة اليوم للمستخدم |

---

## ✅ القائمة النهائية

- [ ] تشغيل `sql/daily_games.sql` في Supabase
- [ ] تحديث `components/Buzzer.tsx` لاستخدام `gamePlayService`
- [ ] إضافة `getUserGameStats()` في صفحة البروفايل
- [ ] تحديث عداد النقاط ليعكس البيانات من Supabase
- [ ] اختبار اللعبة للتأكد من إضافة النقاط بشكل صحيح

