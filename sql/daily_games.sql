-- إنشاء جدول wallet إذا كان غير موجود
CREATE TABLE IF NOT EXISTS wallet (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  total_points INT DEFAULT 0,
  balance DECIMAL(10, 2) DEFAULT 0.00,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- إضافة فهرس للبحث السريع
CREATE INDEX IF NOT EXISTS idx_wallet_user_id ON wallet(user_id);

-- جدول تتبع اللعبات اليومية
CREATE TABLE IF NOT EXISTS daily_game_plays (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  game_type VARCHAR(50) NOT NULL DEFAULT 'fruit_catcher', -- نوع اللعبة
  played_date DATE NOT NULL DEFAULT CURRENT_DATE,
  device_fingerprint VARCHAR(255), -- بصمة الجهاز (اختياري)
  points_earned INT NOT NULL DEFAULT 50,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  
  -- منع لعب نفس اللعبة أكثر من مرة في نفس اليوم من نفس الحساب
  UNIQUE(user_id, game_type, played_date),
  
  -- منع لعب نفس اللعبة أكثر من مرة في نفس اليوم من نفس الجهاز
  UNIQUE(device_fingerprint, game_type, played_date)
);

-- فهرسات للبحث السريع
CREATE INDEX IF NOT EXISTS idx_daily_games_user_date ON daily_game_plays(user_id, played_date);
CREATE INDEX IF NOT EXISTS idx_daily_games_device_date ON daily_game_plays(device_fingerprint, played_date);
CREATE INDEX IF NOT EXISTS idx_daily_games_type_date ON daily_game_plays(game_type, played_date);

-- جدول سجل النقاط (لتتبع كل معاملة)
CREATE TABLE IF NOT EXISTS points_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  game_play_id UUID REFERENCES daily_game_plays(id) ON DELETE SET NULL,
  points INT NOT NULL,
  description VARCHAR(255),
  transaction_type VARCHAR(50) NOT NULL DEFAULT 'game_reward', -- game_reward, purchase, refund, etc
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- فهرسات للبحث السريع
CREATE INDEX IF NOT EXISTS idx_points_user ON points_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_points_user_date ON points_transactions(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_points_type ON points_transactions(transaction_type);

-- حذف الدوال القديمة إذا كانت موجودة
DROP FUNCTION IF EXISTS record_game_play(UUID, VARCHAR, INT) CASCADE;
DROP FUNCTION IF EXISTS can_play_daily_game(UUID, VARCHAR) CASCADE;
DROP FUNCTION IF EXISTS get_user_game_stats(UUID) CASCADE;

-- دالة للتحقق من إمكانية لعب اللعبة
CREATE OR REPLACE FUNCTION can_play_daily_game(
  p_user_id UUID,
  p_game_type VARCHAR(50)
) RETURNS BOOLEAN AS $$
BEGIN
  RETURN NOT EXISTS (
    SELECT 1 FROM daily_game_plays
    WHERE user_id = p_user_id
      AND game_type = p_game_type
      AND played_date = CURRENT_DATE
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- دالة لتسجيل لعبة تم لعبها مع إضافة النقاط للمحفظة
CREATE OR REPLACE FUNCTION record_game_play(
  p_user_id UUID,
  p_game_type VARCHAR(50),
  p_points INT
) RETURNS TABLE(success BOOLEAN, game_play_id UUID, message VARCHAR, total_balance INT) AS $$
DECLARE
  v_game_play_id UUID;
  v_total_balance INT;
BEGIN
  -- التحقق من عدم لعب نفس اللعبة اليوم
  IF NOT can_play_daily_game(p_user_id, p_game_type) THEN
    RETURN QUERY SELECT FALSE, NULL::UUID, 'اللعبة تم لعبها اليوم بالفعل'::VARCHAR, 0;
    RETURN;
  END IF;
  
  -- إدراج سجل اللعبة
  INSERT INTO daily_game_plays (user_id, game_type, points_earned)
  VALUES (p_user_id, p_game_type, p_points)
  RETURNING daily_game_plays.id INTO v_game_play_id;
  
  -- إدراج معاملة النقاط
  INSERT INTO points_transactions (user_id, game_play_id, points, description, transaction_type)
  VALUES (p_user_id, v_game_play_id, p_points, p_game_type || ' Daily Reward', 'game_reward');
  
  -- تحديث أو إنشاء رصيد المحفظة
  INSERT INTO wallet (user_id, total_points, updated_at)
  VALUES (p_user_id, p_points, CURRENT_TIMESTAMP)
  ON CONFLICT (user_id) 
  DO UPDATE SET 
    total_points = wallet.total_points + p_points,
    updated_at = CURRENT_TIMESTAMP
  RETURNING total_points INTO v_total_balance;
  
  RETURN QUERY SELECT TRUE, v_game_play_id, 'تم إضافة النقاط بنجاح'::VARCHAR, v_total_balance;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- سياسات الأمان RLS
ALTER TABLE wallet ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_game_plays ENABLE ROW LEVEL SECURITY;
ALTER TABLE points_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own wallet" ON wallet;
DROP POLICY IF EXISTS "System can update wallet" ON wallet;
DROP POLICY IF EXISTS "System can insert wallet" ON wallet;
DROP POLICY IF EXISTS "System can delete wallet" ON wallet;  -- ← أضف هذا السطر
DROP POLICY IF EXISTS "Users can view their own game plays" ON daily_game_plays;
DROP POLICY IF EXISTS "Users can insert their own game plays" ON daily_game_plays;
DROP POLICY IF EXISTS "Users can view their own transactions" ON points_transactions;
-- سياسات wallet: يمكن للمستخدمين رؤية محفظتهم فقط
CREATE POLICY "Users can view their own wallet"
  ON wallet FOR SELECT
  USING (auth.uid() = user_id);

-- يمكن للدوال المصرحة تحديث المحفظة
CREATE POLICY "System can update wallet"
  ON wallet FOR UPDATE
  USING (auth.uid() = user_id);

-- يمكن للدوال المصرحة إنشاء محفظة جديدة
CREATE POLICY "System can insert wallet"
  ON wallet FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- يمكن للدوال المصرحة حذف المحفظة
CREATE POLICY "System can delete wallet"
  ON wallet FOR DELETE
  USING (auth.uid() = user_id);

-- سياسات daily_game_plays: يمكن للمستخدمين رؤية سجلاتهم فقط
CREATE POLICY "Users can view their own game plays"
  ON daily_game_plays FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own game plays"
  ON daily_game_plays FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- سياسات points_transactions: يمكن للمستخدمين رؤية معاملاتهم فقط
CREATE POLICY "Users can view their own transactions"
  ON points_transactions FOR SELECT
  USING (auth.uid() = user_id);

-- إنشاء إذن لوظائف التطبيق والجداول
GRANT SELECT ON wallet TO authenticated;
GRANT UPDATE ON wallet TO authenticated;
GRANT INSERT ON wallet TO authenticated;
GRANT SELECT ON daily_game_plays TO authenticated;
GRANT INSERT ON daily_game_plays TO authenticated;
GRANT SELECT ON points_transactions TO authenticated;

-- دالة إضافية: الحصول على إحصائيات اللعب للمستخدم
CREATE OR REPLACE FUNCTION get_user_game_stats(p_user_id UUID)
RETURNS TABLE(
  total_games_played INT,
  total_game_points INT,
  games_this_month INT,
  games_this_week INT,
  current_total_balance INT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    COALESCE((SELECT COUNT(*) FROM daily_game_plays WHERE user_id = p_user_id)::INT, 0),
    COALESCE((SELECT SUM(points) FROM points_transactions WHERE user_id = p_user_id AND transaction_type = 'game_reward')::INT, 0),
    COALESCE((SELECT COUNT(*) FROM daily_game_plays WHERE user_id = p_user_id AND played_date >= CURRENT_DATE - INTERVAL '30 days')::INT, 0),
    COALESCE((SELECT COUNT(*) FROM daily_game_plays WHERE user_id = p_user_id AND played_date >= CURRENT_DATE - INTERVAL '7 days')::INT, 0),
    COALESCE((SELECT total_points FROM wallet WHERE user_id = p_user_id)::INT, 0);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- إعطاء الإذن للدوال بعد إنشاؤها
GRANT EXECUTE ON FUNCTION can_play_daily_game TO authenticated;
GRANT EXECUTE ON FUNCTION record_game_play TO authenticated;
GRANT EXECUTE ON FUNCTION get_user_game_stats TO authenticated;
