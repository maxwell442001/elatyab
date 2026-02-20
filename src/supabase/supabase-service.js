"use client";

import { supabase } from './supabase-config';
import * as dataLoader from '../utils/dataLoader';

export const GUEST_USER_ID = '00000000-0000-0000-0000-000000000000';

const normalizeProduct = (p) => {
  if (!p) return null;
  return {
    ...p,
    name_ar: p.name_ar || p.name,
    name_en: p.name_en || p.nameEn,
    description_ar: p.description_ar || p.desc,
    image_url: p.image_url || (p.images && p.images[0]) || p.image,
    images: p.images || [p.image_url || p.image].filter(Boolean),
    price: parseFloat(p.price || 0),
    unit: p.unit || 'كيلو',
    bts_points: p.bts_points || 0,
    bts_enabled: p.bts_enabled || false
  };
};

export const productService = {
  getProductsByCategory: async (catIdOrName) => {
    try {
      // 1. محاولة الجلب من Supabase
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('category_id', catIdOrName);

      // 2. إذا نجح الطلب ووجد بيانات، نعيدها
      if (!error && data && data.length > 0) {
        return { success: true, data: data.map(normalizeProduct) };
      }

      // 3. إذا لم يجد بيانات (مصفوفة فارغة) أو حدث خطأ، ننتقل للملف المحلي
      throw new Error("No data in Supabase, falling back to local JSON");
    } catch (e) {
      console.log("Using local products fallback for:", catIdOrName);
      // البحث في الملف المحلي باستخدام المعرف أو الاسم
      const localData = dataLoader.getProductsByCategory(catIdOrName);
      return { success: true, data: localData.map(normalizeProduct) };
    }
  },
  getFeaturedProducts: async () => {
    const data = dataLoader.getFeaturedOffers();
    return { success: true, data: data.map(normalizeProduct) };
  },
  getAllProducts: async () => {
    try {
      const { data, error } = await supabase.from('products').select('*');
      if (!error && data) return { success: true, data: data.map(normalizeProduct) };
      throw new Error();
    } catch (e) {
      return { success: true, data: dataLoader.getAllProducts().map(normalizeProduct) };
    }
  }
};

export const categoryService = {
  getCategories: async () => {
    try {
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .order('display_order', { ascending: true });

      if (!error && data && data.length > 0) return { success: true, data };
      throw new Error("No categories in DB");
    } catch (e) {
      return { success: true, data: dataLoader.getAllCategories() };
    }
  },
  addCategory: async (category) => {
    try {
      const { data, error } = await supabase
        .from('categories')
        .insert([category])
        .select()
        .single();
      return { success: !error, data, error };
    } catch (e) {
      return { success: false, error: e.message };
    }
  },
  updateCategory: async (id, category) => {
    try {
      const { data, error } = await supabase
        .from('categories')
        .update(category)
        .eq('id', id)
        .select()
        .single();
      return { success: !error, data, error };
    } catch (e) {
      return { success: false, error: e.message };
    }
  },
  deleteCategory: async (id) => {
    try {
      const { error } = await supabase
        .from('categories')
        .delete()
        .eq('id', id);
      return { success: !error, error };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }
};

export const recipeService = {
  getRecipes: async () => {
    try {
      const { data, error } = await supabase
        .from('recipes')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data) return { success: true, data };
      throw error || new Error("No recipes found");
    } catch (e) {
      console.error("Error fetching recipes:", e);
      return { success: false, error: e.message };
    }
  },
  getRecipeById: async (id) => {
    try {
      const { data, error } = await supabase
        .from('recipes')
        .select('*')
        .eq('id', id)
        .single();

      if (!error && data) return { success: true, data };
      throw error;
    } catch (e) {
      return { success: false, error: e.message };
    }
  },
  addRecipe: async (recipe) => {
    try {
      const { data, error } = await supabase
        .from('recipes')
        .insert([recipe])
        .select();
      return { success: !error, data, error };
    } catch (e) { return { success: false, error: e.message }; }
  },
  updateRecipe: async (id, recipe) => {
    try {
      const { data, error } = await supabase
        .from('recipes')
        .update(recipe)
        .eq('id', id)
        .select();
      return { success: !error, data, error };
    } catch (e) { return { success: false, error: e.message }; }
  },
  deleteRecipe: async (id) => {
    try {
      const { error } = await supabase
        .from('recipes')
        .delete()
        .eq('id', id);
      return { success: !error, error };
    } catch (e) { return { success: false, error: e.message }; }
  }
};

// ... بقية الخدمات (authService, orderService, etc.) تبقى كما هي
export const authService = {
  signOut: async () => {
    const { error } = await supabase.auth.signOut();
    return { success: !error, error: error?.message };
  },
  getCurrentUser: async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) return { success: true, user };
      throw new Error();
    } catch (error) {
      return { success: true, user: { id: GUEST_USER_ID, email: 'guest@elatyab.com', user_metadata: { full_name: 'زائر الأطيب' } } };
    }
  }
};

export const cartService = {
  getCart: async (userId) => {
    try {
      const { data, error } = await supabase.from('cart').select('*, products(*)').eq('user_id', userId);
      return { success: !error, data: data || [] };
    } catch (e) { return { success: true, data: [] }; }
  },
  addToCart: async (userId, product_id, quantity = 1) => {
    try {
      const { data, error } = await supabase.from('cart').upsert({ user_id: userId, product_id, quantity }, { onConflict: 'user_id, product_id' }).select();
      return { success: !error, data };
    } catch (e) { return { success: false }; }
  }
};

export const walletService = {
  PROFIT_MULTIPLIER: 1.5, // 50% Profit Bonus
  getWallet: async (userId) => {
    try {
      // Try to get from new wallet table first (has game points)
      const { data: newWallet, error: newError } = await supabase
        .from('wallet')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (newWallet && !newError) {
        return { 
          success: true, 
          data: {
            id: newWallet.id || '',
            user_id: newWallet.user_id,
            total_points: newWallet.total_points || 0,
            points_balance: newWallet.total_points || 0, // Alias for compatibility
            balance: newWallet.balance || 0,
            created_at: newWallet.created_at,
            updated_at: newWallet.updated_at
          } 
        };
      }

      // Fallback to old wallets table
      const { data, error } = await supabase
        .from('wallets')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (error && error.code === 'PGRST116') {
        const { data: createdWallet, error: createError } = await supabase
          .from('wallet')
          .insert([{ user_id: userId, total_points: 0, balance: 0 }])
          .select()
          .single();
        if (createError) throw createError;
        return { 
          success: true, 
          data: {
            id: createdWallet.id || '',
            user_id: createdWallet.user_id,
            total_points: 0,
            points_balance: 0,
            balance: 0,
            created_at: createdWallet.created_at,
            updated_at: createdWallet.updated_at
          } 
        };
      }

      if (error) throw error;
      return { 
        success: true, 
        data: {
          ...data,
          total_points: data?.total_points || data?.points_balance || 0,
          points_balance: data?.points_balance || data?.total_points || 0
        }
      };
    } catch (e) {
      console.error("Wallet error:", e);
      return { success: false, error: e.message };
    }
  },
  addMoney: async (userId, amount, description = 'Recharge') => {
    try {
      const walletRes = await walletService.getWallet(userId);
      if (!walletRes.success) throw new Error(walletRes.error);
      const wallet = walletRes.data;

      const newBalance = parseFloat(wallet.balance) + parseFloat(amount);
      const { data: updatedWallet, error: updateError } = await supabase
        .from('wallets')
        .update({ balance: newBalance, updated_at: new Date() })
        .eq('id', wallet.id)
        .select()
        .single();

      if (updateError) throw updateError;

      // Update Monthly Stats (Profit)
      const currentMonth = new Date().toISOString().slice(0, 7);
      await supabase.from('user_monthly_stats').upsert({
        user_id: userId,
        month: currentMonth,
        profit_earned: 0 // Will initialize if not exists
      }, { onConflict: 'user_id, month' });

      // Fetch or use RPC to increment
      const { data: stats } = await supabase
        .from('user_monthly_stats')
        .select('profit_earned')
        .eq('user_id', userId)
        .eq('month', currentMonth)
        .single();

      await supabase
        .from('user_monthly_stats')
        .update({
          profit_earned: (parseFloat(stats?.profit_earned || 0) + parseFloat(amount)),
          updated_at: new Date()
        })
        .eq('user_id', userId)
        .eq('month', currentMonth);

      // 3. Record transaction
      await supabase
        .from('wallet_transactions')
        .insert([{
          wallet_id: wallet.id,
          transaction_type: 'charge',
          amount: amount,
          status: 'completed',
          description: description
        }]);

      return { success: true, data: updatedWallet };
    } catch (e) {
      console.error("Add money error:", e);
      return { success: false, error: e.message };
    }
  },
  addPoints: async (userId, points, description = 'Loyalty points added') => {
    try {
      const walletRes = await walletService.getWallet(userId);
      if (!walletRes.success) throw new Error(walletRes.error);
      const wallet = walletRes.data;

      const newPoints = (wallet.points_balance || 0) + Math.round(points);

      // Update points_balance
      console.log(`Updating wallet ${wallet.id} with ${newPoints} points...`);
      const { data: updatedWallet, error: updateError } = await supabase
        .from('wallets')
        .update({ points_balance: newPoints, updated_at: new Date().toISOString() })
        .eq('id', wallet.id)
        .select()
        .single();

      if (updateError) {
        console.error("Wallet update error:", updateError);
        throw updateError;
      }
      console.log("Wallet updated successfully:", updatedWallet);

      // 2. Record Points Transaction
      console.log("Recording points transaction...");
      await supabase
        .from('wallet_transactions')
        .insert([{
          wallet_id: wallet.id,
          transaction_type: 'refund', // Closest type or use a new one if allowed
          amount: points, // Using amount column for points too
          status: 'completed',
          description: description,
          metadata: { is_points: true, points_awarded: Math.round(points) }
        }]);

      console.log("Monthly stats update started...");
      // Update Monthly Stats
      const currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM
      const { error: statsError } = await supabase.rpc('increment_monthly_stats', {
        p_user_id: userId,
        p_month: currentMonth,
        p_points: Math.round(points)
      });

      // Fallback if RPC doesn't exist (UPSERT logic)
      if (statsError) {
        const { data: currentStats } = await supabase
          .from('user_monthly_stats')
          .select('*')
          .eq('user_id', userId)
          .eq('month', currentMonth)
          .single();

        if (currentStats) {
          await supabase
            .from('user_monthly_stats')
            .update({
              points_earned: currentStats.points_earned + Math.round(points),
              updated_at: new Date()
            })
            .eq('id', currentStats.id);
        } else {
          await supabase
            .from('user_monthly_stats')
            .insert([{
              user_id: userId,
              month: currentMonth,
              points_earned: Math.round(points)
            }]);
        }
      }

      return { success: true, data: updatedWallet };
    } catch (e) {
      console.error("Add points error:", e);
      return { success: false, error: e.message };
    }
  },
  getMonthlyStats: async (userId) => {
    try {
      const currentMonth = new Date().toISOString().slice(0, 7);
      const { data, error } = await supabase
        .from('user_monthly_stats')
        .select('*')
        .eq('user_id', userId)
        .eq('month', currentMonth)
        .single();

      if (error && error.code === 'PGRST116') return { success: true, data: { points_earned: 0, profit_earned: 0 } };
      return { success: !error, data };
    } catch (e) { return { success: false }; }
  },
  getTransactions: async (userId) => {
    try {
      const walletRes = await walletService.getWallet(userId);
      if (!walletRes.success) return { success: true, data: [] };

      const { data, error } = await supabase
        .from('wallet_transactions')
        .select('*')
        .eq('wallet_id', walletRes.data.id)
        .order('created_at', { ascending: false });

      return { success: !error, data: data || [] };
    } catch (e) { return { success: true, data: [] }; }
  },
  // Award reward points based on purchase amount (1 point per 10 SAR)
  awardRewardPoints: async (userId, orderAmount, orderId) => {
    try {
      const rewardPoints = Math.floor(orderAmount / 10); // 1 point per 10 SAR
      if (rewardPoints <= 0) return { success: true, pointsAwarded: 0 };

      // Get wallet first
      const walletRes = await walletService.getWallet(userId);
      if (!walletRes.success) throw new Error('Failed to get wallet');
      
      const wallet = walletRes.data;
      const newBalance = (wallet.total_points || 0) + rewardPoints;

      // Update new wallet table (from SQL)
      const { error: updateError } = await supabase
        .from('wallet')
        .update({ 
          total_points: newBalance,
          updated_at: new Date()
        })
        .eq('user_id', userId);

      if (updateError) throw updateError;

      // Record transaction
      await supabase
        .from('points_transactions')
        .insert([{
          user_id: userId,
          points: rewardPoints,
          description: `Reward points from order #${orderId}`,
          transaction_type: 'purchase_reward'
        }]);

      return { success: true, pointsAwarded: rewardPoints, newBalance };
    } catch (e) {
      console.error("Reward points error:", e);
      return { success: false, error: e.message, pointsAwarded: 0 };
    }
  },

  // Convert points to balance (1 point = 0.01 EGP)
  convertPointsToBalance: async (userId, pointsToConvert) => {
    try {
      // Validate minimum points
      if (!pointsToConvert || pointsToConvert < 100) {
        return { 
          success: false, 
          error: 'Minimum 100 points required for conversion' 
        };
      }

      console.log(`[Points Conversion] Starting conversion: userId=${userId}, points=${pointsToConvert}`);

      // Call the SQL RPC function
      const { data, error } = await supabase
        .rpc('convert_points_to_balance', {
          p_user_id: userId,
          p_points_to_convert: pointsToConvert
        });

      console.log('[Points Conversion] RPC Response:', { data, error });

      if (error) {
        console.error('Points conversion RPC error:', error);
        return { 
          success: false, 
          error: error.message || 'Failed to convert points',
          hint: error.hint
        };
      }

      if (!data) {
        console.error('Points conversion: No data returned');
        return { 
          success: false, 
          error: 'No data returned from conversion'
        };
      }

      if (data.success === false) {
        console.error('Points conversion failed:', data.error);
        return { 
          success: false, 
          error: data.error || 'Conversion failed'
        };
      }

      console.log('[Points Conversion] Success:', data);
      return {
        success: true,
        points_converted: data.points_converted,
        amount_received: data.amount_received,
        new_balance: data.new_balance,
        new_points: data.new_points
      };
    } catch (e) {
      console.error('Points conversion error:', e);
      return { 
        success: false, 
        error: e.message || 'An error occurred during conversion'
      };
    }
  },

  // Get points conversion history
  getConversionHistory: async (userId, limit = 10) => {
    try {
      const { data, error } = await supabase
        .from('point_conversions')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) {
        console.error('Get conversion history error:', error);
        return { success: false, data: [] };
      }

      return { success: true, data: data || [] };
    } catch (e) {
      console.error('Conversion history error:', e);
      return { success: false, data: [] };
    }
  }
};

export const orderService = {
  createOrder: async (orderData, items) => {
    try {
      const orderNumber = `ORD-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 1000)}`;

      // 1. Insert into orders table
      const { data: order, error: orderError } = await supabase
        .from('orders')
        .insert([{
          ...orderData,
          order_number: orderNumber,
          status: 'pending'
        }])
        .select()
        .single();

      if (orderError) throw orderError;

      // 2. Insert into order_items table
      const orderItems = items.map(item => ({
        order_id: order.id,
        product_id: item.product_id,
        quantity: item.quantity,
        unit_price: item.price,
        subtotal: item.price * item.quantity
      }));

      const { error: itemsError } = await supabase
        .from('order_items')
        .insert(orderItems);

      if (itemsError) throw itemsError;

      // 3. Send email notification to admin
      try {
        // Dynamically import the email service
        const { sendOrderNotificationToAdmin } = await import('../services/emailService.js');

        // Send email notification (don't wait for it to complete)
        sendOrderNotificationToAdmin(order, items).then(result => {
          if (result.success) {
            console.log('✅ Admin email notification sent successfully');
          } else {
            console.warn('⚠️ Failed to send admin email notification:', result.error);
          }
        }).catch(err => {
          console.warn('⚠️ Email notification error:', err);
        });
      } catch (emailError) {
        // Don't fail the order if email fails
        console.warn('⚠️ Could not send email notification:', emailError);
      }

      // 4. Award reward points based on order total (1 point per 10 SAR)
      if (orderData.total_amount && orderData.user_id) {
        const rewardRes = await walletService.awardRewardPoints(
          orderData.user_id, 
          orderData.total_amount, 
          order.order_number
        );
        if (rewardRes.success && rewardRes.pointsAwarded > 0) {
          console.log(`✅ Awarded ${rewardRes.pointsAwarded} reward points for order ${order.order_number}`);
        }
      }

      return { success: true, data: order };
    } catch (error) {
      console.error('Error creating order:', error);
      return { success: false, error: error.message };
    }
  },
  
  // Get pending orders for a user
  getPendingOrders: async (userId) => {
    try {
      const { data, error } = await supabase
        .from('orders')
        .select('*, items:order_items(*)')
        .eq('user_id', userId)
        .in('status', ['pending', 'processing', 'packed'])
        .order('created_at', { ascending: false })
        .limit(10);

      if (error) {
        console.error('Get pending orders error:', error);
        return { success: false, data: [] };
      }

      return { success: true, data: data || [] };
    } catch (e) {
      console.error('Pending orders error:', e);
      return { success: false, data: [] };
    }
  },

  // Get completed orders (purchases) for a user
  getCompletedOrders: async (userId, limit = 10) => {
    try {
      const { data, error } = await supabase
        .from('orders')
        .select('*, items:order_items(*)')
        .eq('user_id', userId)
        .eq('status', 'completed')
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) {
        console.error('Get completed orders error:', error);
        return { success: false, data: [] };
      }

      return { success: true, data: data || [] };
    } catch (e) {
      console.error('Completed orders error:', e);
      return { success: false, data: [] };
    }
  }
};


