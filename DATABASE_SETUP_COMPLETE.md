# ✅ تطبيق نظام النقاط اليومية - نسخة محسّنة

## 📋 ما تم إصلاحه

### ✅ المشاكل السابقة التي تم تصحيحها:
1. ❌ جدول `wallet` غير موجود → ✅ سيتم إنشاؤه تلقائياً
2. ❌ صيغة SQL خاطئة → ✅ صيغة صحيحة مع `IF NOT EXISTS`
3. ❌ سياسات أمان ناقصة → ✅ سياسات RLS شاملة لجميع الجداول
4. ❌ إذنات ناقصة → ✅ إذنات كاملة للمستخدمين والدوال

---

## 🚀 خطوات التنفيذ

### الخطوة 1: نسخ كود SQL الكامل

قم بنسخ محتوى [sql/daily_games.sql](sql/daily_games.sql) بالكامل

### الخطوة 2: الذهاب إلى Supabase

```
https://supabase.com/dashboard
↓
اختر مشروعك (Atyab)
↓
SQL Editor
↓
Untitled Query
```

### الخطوة 3: الصق الكود وشغّله

```
✓ Paste the entire code
✓ Click RUN (Ctrl + Enter)
```

### الخطوة 4: تحقق من النتائج

يجب أن ترى:
- ✅ جدول `wallet` تم إنشاؤه
- ✅ جدول `daily_game_plays` تم إنشاؤه
- ✅ جدول `points_transactions` تم إنشاؤه
- ✅ 3 دوال (functions) تم إنشاؤها
- ✅ سياسات RLS تم تفعيلها

---

## 🎮 تحديث لعبة الفواكه

### في ملف [components/Buzzer.tsx](components/Buzzer.tsx)

#### الخطوة 1: استيراد الخدمة
```typescript
import { gamePlayService } from '../src/supabase/game-play-service';
```

#### الخطوة 2: استبدال handleGameEnd

**قبل:**
```typescript
const res = await walletService.addPoints(
  currentUser.id,
  DAILY_REWARD_PTS,
  'Fruit Catcher Game Daily Reward'
);
```

**بعد:**
```typescript
const res = await gamePlayService.recordGamePlay(
  currentUser.id,
  'fruit_catcher',
  DAILY_REWARD_PTS
);
```

#### الخطوة 3: استخدام الرصيد الجديد

```typescript
if (res.success) {
  console.log('الرصيد الجديد:', res.totalBalance);
  
  // تحديث واجهة المستخدم
  setTotalPoints(res.totalBalance);
  
  setTimeout(async () => {
    try {
      await refreshWallet?.();
      await refetchWalletData?.();
    } catch (error) {
      console.log('Wallet refresh completed');
    }
  }, 300);

  toast.success(
    language === 'ar'
      ? `🎉 مبروك! ربحت ${DAILY_REWARD_PTS} نقطة أطيب!`
      : `🎉 Congrats! You earned ${DAILY_REWARD_PTS} Atyab Points!`,
    { id: 'fruit-game-win', duration: 4000 }
  );
}
```

---

## 📊 هيكل قاعدة البيانات

### جدول `wallet`
```
id                 → UUID (معرف فريد)
user_id            → UUID (ربط مع المستخدم) - UNIQUE
total_points       → INT (إجمالي النقاط من اللعب)
balance            → DECIMAL (الرصيد المالي - اختياري)
created_at         → TIMESTAMP (تاريخ الإنشاء)
updated_at         → TIMESTAMP (آخر تحديث)
```

### جدول `daily_game_plays`
```
id                 → UUID
user_id            → UUID
game_type          → VARCHAR (مثال: 'fruit_catcher')
played_date        → DATE
points_earned      → INT
created_at         → TIMESTAMP

CONSTRAINTS:
  - UNIQUE(user_id, game_type, played_date) 
    → منع اللعب أكثر من مرة في نفس اليوم
```

### جدول `points_transactions`
```
id                 → UUID
user_id            → UUID
game_play_id       → UUID (ربط اختياري)
points             → INT
description        → VARCHAR
transaction_type   → VARCHAR (game_reward, purchase, refund)
created_at         → TIMESTAMP
```

---

## 🔧 الدوال المتاحة

### 1️⃣ `recordGamePlay()` - **الأهم**
تسجيل لعبة وإضافة النقاط

```typescript
const res = await gamePlayService.recordGamePlay(
  userId,           // معرف المستخدم
  'fruit_catcher',  // نوع اللعبة
  50                // عدد النقاط
);

// النتيجة:
{
  success: boolean,
  gamePlayId: UUID,
  message: string,
  totalBalance: number  // ✨ الرصيد الجديد
}
```

### 2️⃣ `canPlayToday()`
التحقق من إمكانية اللعب

```typescript
const canPlay = await gamePlayService.canPlayToday(userId, 'fruit_catcher');
if (!canPlay) {
  toast.error('لقد لعبت اليوم بالفعل!');
}
```

### 3️⃣ `getUserGameStats()`
إحصائيات كاملة للمستخدم

```typescript
const stats = await gamePlayService.getUserGameStats(userId);

// النتيجة:
{
  totalGamesPlayed: 10,       // إجمالي اللعبات
  totalGamePoints: 500,        // إجمالي نقاط اللعب
  gamesThisMonth: 8,          // لعبات هذا الشهر
  gamesThisWeek: 3,           // لعبات هذا الأسبوع
  currentTotalBalance: 500    // الرصيد الحالي 💰
}
```

### 4️⃣ `getGameHistory()`
سجل اللعبات السابقة

```typescript
const history = await gamePlayService.getGameHistory(userId);
// [{ id, user_id, game_type, played_date, points_earned... }]
```

### 5️⃣ `getGamePlayToday()`
لعبة اليوم (إن وجدت)

```typescript
const todayGame = await gamePlayService.getGamePlayToday(userId);
if (todayGame) {
  console.log('لقد لعبت اليوم بالفعل');
}
```

---

## 📱 عرض النقاط في الواجهة

### في شريط العنوان أو صفحة البروفايل:
```typescript
import { gamePlayService } from '../src/supabase/game-play-service';

function WalletDisplay({ user }) {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    if (user?.id) {
      gamePlayService.getUserGameStats(user.id).then(setStats);
    }
  }, [user]);

  if (!stats) return <div>جاري التحميل...</div>;

  return (
    <div>
      <h3>💰 رصيدك: {stats.currentTotalBalance} نقطة</h3>
      <p>اللعبات: {stats.totalGamesPlayed}</p>
      <p>هذا الأسبوع: {stats.gamesThisWeek}</p>
    </div>
  );
}
```

---

## ✅ قائمة المراجعة

- [ ] **نسخ كود SQL** من [sql/daily_games.sql](sql/daily_games.sql)
- [ ] **الذهاب إلى Supabase** → SQL Editor
- [ ] **تشغيل الكود** بالكامل ✓
- [ ] **التحقق من الجداول** في Supabase Dashboard
- [ ] **استيراد gamePlayService** في Buzzer.tsx
- [ ] **استبدال walletService.addPoints** بـ gamePlayService.recordGamePlay
- [ ] **تحديث handleGameEnd** لاستخدام totalBalance
- [ ] **اختبار اللعبة** والتحقق من:
  - ✓ النقاط تُضاف بشكل صحيح
  - ✓ رسالة "لقد لعبت اليوم بالفعل" عند إعادة اللعب
  - ✓ النقاط تظهر على الملف الشخصي
  - ✓ الرصيد يتحدث فوراً

---

## 🆘 استكشاف الأخطاء

### إذا ظهر خطأ "relation does not exist"
```sql
-- تحقق من وجود الجداول:
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public';

-- إعادة التشغيل من جديد
```

### إذا ظهر خطأ البيانات المكررة
```sql
-- امسح البيانات القديمة:
DROP TABLE IF EXISTS points_transactions CASCADE;
DROP TABLE IF EXISTS daily_game_plays CASCADE;

-- ثم شغّل الملف من جديد
```

### إذا لم تظهر النقاط في الواجهة
```typescript
// تحقق من تحديث AppContext:
setTotalPoints(res.totalBalance);

// وشغّل refreshWallet():
await refreshWallet?.();
```

---

## 📞 الدعم والمساعدة

إذا واجهت مشكلة في التطبيق:
1. تحقق من وجود الجداول في Supabase
2. تأكد من استيراد الخدمة بشكل صحيح
3. فعّل console logs للتحقق من البيانات المرجعة
4. راجع سياسات RLS إذا كان هناك خطأ في الوصول

