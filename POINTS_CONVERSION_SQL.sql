-- ============================================================
-- نظام تحويل نقاط الاطيب إلى رصيد حقيقي
-- ============================================================

-- 0. حذف الجدول والدوال القديمة (تنظيف)
DROP TABLE IF EXISTS point_conversions CASCADE;
DROP FUNCTION IF EXISTS convert_points_to_balance(UUID, INTEGER) CASCADE;
DROP FUNCTION IF EXISTS get_point_conversion_history(UUID, INTEGER) CASCADE;

-- 1. إنشاء جدول تسجيل عمليات التحويل
CREATE TABLE IF NOT EXISTS point_conversions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  points_converted INTEGER NOT NULL,
  amount_received DECIMAL(10, 2) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  status VARCHAR(20) DEFAULT 'completed'
);

-- فهرس لتحسين الأداء
CREATE INDEX IF NOT EXISTS idx_point_conversions_user_id ON point_conversions(user_id);
CREATE INDEX IF NOT EXISTS idx_point_conversions_created_at ON point_conversions(created_at);

-- ============================================================
-- 2. دالة تحويل النقاط إلى رصيد
-- ============================================================
CREATE OR REPLACE FUNCTION convert_points_to_balance(
  p_user_id UUID,
  p_points_to_convert INTEGER
)
RETURNS JSON AS $$
DECLARE
  v_current_points INTEGER;
  v_current_balance DECIMAL;
  v_converted_amount DECIMAL;
  v_result JSON;
  v_rows_updated INTEGER;
BEGIN
  -- التحقق من صحة المدخلات
  IF p_points_to_convert < 100 THEN
    RETURN json_build_object(
      'success', false,
      'error', 'الحد الأدنى للتحويل 100 نقطة',
      'min_points', 100
    );
  END IF;

  -- الحصول على رصيد النقاط والمبلغ الحالي
  SELECT total_points, balance INTO v_current_points, v_current_balance
  FROM wallet
  WHERE user_id = p_user_id;

  -- التحقق من وجود المحفظة
  IF v_current_points IS NULL THEN
    RETURN json_build_object(
      'success', false,
      'error', 'لا توجد محفظة لهذا المستخدم'
    );
  END IF;

  -- التحقق من توفر النقاط
  IF v_current_points < p_points_to_convert THEN
    RETURN json_build_object(
      'success', false,
      'error', 'لا توجد نقاط كافية',
      'available_points', v_current_points,
      'requested_points', p_points_to_convert
    );
  END IF;

  -- حساب المبلغ (كل 100 نقطة = 1 جنيه)
  v_converted_amount := ROUND(p_points_to_convert::NUMERIC / 100.0, 2);

  -- تحديث المحفظة مع التحقق من النتيجة
  UPDATE wallet
  SET 
    total_points = total_points - p_points_to_convert,
    balance = balance + v_converted_amount,
    updated_at = CURRENT_TIMESTAMP
  WHERE user_id = p_user_id;

  GET DIAGNOSTICS v_rows_updated = ROW_COUNT;

  IF v_rows_updated = 0 THEN
    RETURN json_build_object(
      'success', false,
      'error', 'فشل تحديث المحفظة'
    );
  END IF;

  -- تسجيل عملية التحويل
  BEGIN
    INSERT INTO point_conversions (user_id, points_converted, amount_received)
    VALUES (p_user_id, p_points_to_convert, v_converted_amount);
  EXCEPTION WHEN OTHERS THEN
    -- حتى لو فشل الإدراج، العملية نجحت على wallets
    NULL;
  END;

  -- إرجاع النتيجة مع الرصيد الجديد
  v_result := json_build_object(
    'success', true,
    'points_converted', p_points_to_convert,
    'amount_received', v_converted_amount,
    'new_balance', (v_current_balance + v_converted_amount),
    'new_points', (v_current_points - p_points_to_convert),
    'message', 'تم تحويل النقاط بنجاح'
  );

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ============================================================
-- 3. إضافة دالة لجلب سجل التحويلات
-- ============================================================
CREATE OR REPLACE FUNCTION get_point_conversion_history(p_user_id UUID, p_limit INTEGER DEFAULT 10)
RETURNS TABLE(
  id UUID,
  points_converted INTEGER,
  amount_received DECIMAL,
  created_at TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    pc.id,
    pc.points_converted,
    pc.amount_received,
    pc.created_at
  FROM point_conversions pc
  WHERE pc.user_id = p_user_id
  ORDER BY pc.created_at DESC
  LIMIT p_limit;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- 4. إضافة RLS (Row Level Security) للجدول الجديد
-- ============================================================
ALTER TABLE point_conversions ENABLE ROW LEVEL SECURITY;

-- إنشاء السياسات الجديدة
CREATE POLICY "Users can view own point conversions" ON point_conversions
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "System can insert conversions" ON point_conversions
  FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Users can't update conversions" ON point_conversions
  FOR UPDATE
  WITH CHECK (false);

CREATE POLICY "Users can't delete conversions" ON point_conversions
  FOR DELETE
  USING (false);

-- ============================================================
-- 5. إضافة حقل في جدول transactions لتسجيل التحويلات (اختياري)
-- ============================================================
-- ALTER TABLE transactions 
-- ADD COLUMN IF NOT EXISTS conversion_id UUID REFERENCES point_conversions(id);

-- ============================================================
-- أمثلة الاستخدام:
-- ============================================================

-- تحويل 500 نقطة لمستخدم معين
-- SELECT convert_points_to_balance('user-uuid-here', 500);

-- الحصول على سجل التحويلات
-- SELECT * FROM get_point_conversion_history('user-uuid-here', 10);

-- عرض إجمالي النقاط المحولة والمبالغ
-- SELECT 
--   COUNT(*) as total_conversions,
--   SUM(points_converted) as total_points_converted,
--   SUM(amount_received) as total_amount_received
-- FROM point_conversions
-- WHERE user_id = 'user-uuid-here';
