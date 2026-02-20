import { supabase } from './supabase-config';

export const gamePlayService = {
  /**
   * التحقق من إمكانية لعب اللعبة اليوم
   * @param userId معرف المستخدم
   * @param gameType نوع اللعبة (fruit_catcher, maze, إلخ)
   */
  async canPlayToday(userId: string, gameType: string = 'fruit_catcher'): Promise<boolean> {
    try {
      const { data, error } = await supabase.rpc('can_play_daily_game', {
        p_user_id: userId,
        p_game_type: gameType,
      });

      if (error) {
        console.error('خطأ في التحقق من اللعبة:', error);
        return false;
      }

      return data === true;
    } catch (error) {
      console.error('خطأ في canPlayToday:', error);
      return false;
    }
  },

  /**
   * تسجيل لعبة تم لعبها وإضافة النقاط
   * @param userId معرف المستخدم
   * @param gameType نوع اللعبة
   * @param points عدد النقاط المكتسبة
   */
  async recordGamePlay(
    userId: string,
    gameType: string = 'fruit_catcher',
    points: number = 50
  ): Promise<{ 
    success: boolean; 
    gamePlayId?: string; 
    message: string;
    totalBalance?: number;
  }> {
    try {
      const { data, error } = await supabase.rpc('record_game_play', {
        p_user_id: userId,
        p_game_type: gameType,
        p_points: points,
      });

      if (error) {
        console.error('خطأ في تسجيل اللعبة:', error);
        return {
          success: false,
          message: error.message || 'فشل تسجيل اللعبة',
        };
      }

      if (data && data.length > 0) {
        const result = data[0];
        return {
          success: result.success,
          gamePlayId: result.game_play_id,
          message: result.message,
          totalBalance: result.total_balance, // الرصيد الجديد
        };
      }

      return { success: false, message: 'لا توجد بيانات مرجعة' };
    } catch (error) {
      console.error('خطأ في recordGamePlay:', error);
      return {
        success: false,
        message: 'حدث خطأ أثناء تسجيل اللعبة',
      };
    }
  },

  /**
   * الحصول على سجل اللعبات للمستخدم
   * @param userId معرف المستخدم
   * @param gameType نوع اللعبة (اختياري)
   */
  async getGameHistory(userId: string, gameType?: string) {
    try {
      let query = supabase
        .from('daily_game_plays')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (gameType) {
        query = query.eq('game_type', gameType);
      }

      const { data, error } = await query;

      if (error) {
        console.error('خطأ في جلب السجل:', error);
        return [];
      }

      return data || [];
    } catch (error) {
      console.error('خطأ في getGameHistory:', error);
      return [];
    }
  },

  /**
   * الحصول على إجمالي النقاط من اللعبات
   * @param userId معرف المستخدم
   */
  async getGamePoints(userId: string): Promise<number> {
    try {
      const { data, error } = await supabase
        .from('points_transactions')
        .select('points')
        .eq('user_id', userId)
        .eq('transaction_type', 'game_reward');

      if (error) {
        console.error('خطأ في جلب النقاط:', error);
        return 0;
      }

      return (data || []).reduce((sum, row) => sum + row.points, 0);
    } catch (error) {
      console.error('خطأ في getGamePoints:', error);
      return 0;
    }
  },

  /**
   * التحقق من لعب لعبة محددة اليوم
   * @param userId معرف المستخدم
   * @param gameType نوع اللعبة
   */
  async getGamePlayToday(userId: string, gameType: string = 'fruit_catcher') {
    try {
      const today = new Date().toISOString().split('T')[0];

      const { data, error } = await supabase
        .from('daily_game_plays')
        .select('*')
        .eq('user_id', userId)
        .eq('game_type', gameType)
        .eq('played_date', today)
        .single();

      if (error && error.code !== 'PGRST116') {
        console.error('خطأ في البحث عن اللعبة:', error);
      }

      return data || null;
    } catch (error) {
      console.error('خطأ في getGamePlayToday:', error);
      return null;
    }
  },

  /**
   * الحصول على إحصائيات اللعب الكاملة للمستخدم
   * @param userId معرف المستخدم
   */
  async getUserGameStats(userId: string): Promise<{
    totalGamesPlayed: number;
    totalGamePoints: number;
    gamesThisMonth: number;
    gamesThisWeek: number;
    currentTotalBalance: number;
  } | null> {
    try {
      const { data, error } = await supabase.rpc('get_user_game_stats', {
        p_user_id: userId,
      });

      if (error) {
        console.error('خطأ في جلب الإحصائيات:', error);
        return null;
      }

      if (data && data.length > 0) {
        const result = data[0];
        return {
          totalGamesPlayed: result.total_games_played,
          totalGamePoints: result.total_game_points,
          gamesThisMonth: result.games_this_month,
          gamesThisWeek: result.games_this_week,
          currentTotalBalance: result.current_total_balance,
        };
      }

      return null;
    } catch (error) {
      console.error('خطأ في getUserGameStats:', error);
      return null;
    }
  },};