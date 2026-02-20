# تطبيق نظام اللعبات اليومية - Supabase Database Setup

## الملفات المطلوبة

### 1. ملف SQL (sql/daily_games.sql)
يحتوي على:
- جدول `daily_game_plays`: يتتبع اللعبات التي تم لعبها يومياً
- جدول `points_transactions`: يتتبع جميع معاملات النقاط
- دالة `can_play_daily_game()`: للتحقق من إمكانية لعب اللعبة
- دالة `record_game_play()`: لتسجيل لعبة وإضافة النقاط
- سياسات RLS للأمان

### 2. ملف الخدمة (src/supabase/game-play-service.ts)
يحتوي على الدوال اللازمة للتعامل مع قاعدة البيانات من الأمام

## خطوات التنفيذ

### الخطوة 1: تنفيذ كود SQL في Supabase
1. اذهب إلى https://supabase.com/dashboard
2. اختر مشروعك
3. انقر على "SQL Editor" من الشريط الجانبي
4. انسخ محتوى `sql/daily_games.sql` بالكامل
5. الصق الكود وقم بتنفيذه (Run)
6. تحقق من أن جميع الجداول والدوال تم إنشاؤها بنجاح

### الخطوة 2: تحديث الواجهة الأمامية
استبدل استدعاء `walletService.addPoints()` بـ `gamePlayService.recordGamePlay()`:

```typescript
// قبل:
const res = await walletService.addPoints(
  currentUser.id,
  DAILY_REWARD_PTS,
  'Fruit Catcher Game Daily Reward'
);

// بعد:
const res = await gamePlayService.recordGamePlay(
  currentUser.id,
  'fruit_catcher',
  DAILY_REWARD_PTS
);
```

### الخطوة 3: التحقق من إمكانية اللعب قبل البدء
```typescript
// في دالة start() أو عند بداية اللعبة:
const canPlay = await gamePlayService.canPlayToday(userId, 'fruit_catcher');
if (!canPlay) {
  toast.error('لقد لعبت هذه اللعبة اليوم بالفعل!');
  return;
}
```

## الجداول المنشأة

### جدول daily_game_plays
```
id (UUID)              - معرف الصف
user_id (UUID)         - معرف المستخدم
game_type (VARCHAR)    - نوع اللعبة (fruit_catcher, maze, إلخ)
played_date (DATE)     - تاريخ اللعب
device_fingerprint     - بصمة الجهاز (للحد اليومي للجهاز)
points_earned (INT)    - النقاط المكتسبة
created_at (TIMESTAMP) - وقت التسجيل
```

### جدول points_transactions
```
id (UUID)              - معرف الصف
user_id (UUID)         - معرف المستخدم
game_play_id (UUID)    - ربط مع جدول اللعبات
points (INT)           - عدد النقاط
description (VARCHAR)  - وصف المعاملة
transaction_type       - نوع المعاملة (game_reward, purchase, refund)
created_at (TIMESTAMP) - وقت المعاملة
```

## القيود الموضوعة

### 1. حد يومي للمستخدم
```sql
UNIQUE(user_id, game_type, played_date)
```
**المعنى**: كل مستخدم يمكنه لعب نفس اللعبة مرة واحدة فقط في اليوم

### 2. حد يومي للجهاز (إذا تم توفير بصمة الجهاز)
```sql
UNIQUE(device_fingerprint, game_type, played_date)
```
**المعنى**: نفس الجهاز يمكنه لعب نفس اللعبة مرة واحدة فقط في اليوم (حتى لو تبدل المستخدم)

## سياسات الأمان (RLS)

- المستخدمون يرون سجلاتهم الخاصة فقط
- لا يمكن تعديل السجلات (منع الغش)
- الدوال مصرحة للمستخدمين المصرح لهم فقط

## مثال على الاستخدام الكامل

```typescript
// في Buzzer.tsx - بدلاً من handleGameEnd الحالية
const handleGameEnd = useCallback(async () => {
  if (wonRef.current) return;
  wonRef.current = true;
  setHasWonToday(true);

  // Local update
  lockDeviceToday(); // للحد اليومي المحلي as backup
  if (typeof setTotalPoints === 'function') {
    setTotalPoints((prev: number) => prev + DAILY_REWARD_PTS);
  }

  const currentUser = userRef.current;
  if (!currentUser?.id) return;

  // Server sync - استخدم gamePlayService بدلاً من walletService
  const res = await gamePlayService.recordGamePlay(
    currentUser.id,
    'fruit_catcher',
    DAILY_REWARD_PTS
  );

  if (res.success) {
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
  } else {
    toast.error(
      language === 'ar'
        ? res.message
        : 'Error: ' + res.message
    );
  }
}, [language, refreshWallet, refetchWalletData, setTotalPoints]);
```

## الفوائد

✅ **منع الغش**: الحد اليومي محفوظ في الخادم وليس المتصفح  
✅ **تتبع دقيق**: سجل كامل لكل لعبة وكل نقطة  
✅ **أمان عالي**: سياسات RLS تمنع الوصول غير المصرح  
✅ **توافق متعدد الأجهزة**: يمكن تطبيق الحد على الجهاز أو الحساب  
✅ **سهولة الصيانة**: الدوال مركزية وسهلة التعديل  

## ملخص التغييرات المطلوبة

| الملف | التغيير |
|------|--------|
| `sql/daily_games.sql` | ✅ تم إنشاؤه |
| `src/supabase/game-play-service.ts` | ✅ تم إنشاؤه |
| `components/Buzzer.tsx` | ⏳ يتطلب تحديث handleGameEnd |

