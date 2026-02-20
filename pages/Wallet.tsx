import React, { useEffect, useState } from 'react';
import { Wallet as WalletIcon, ArrowUpRight, ArrowDownLeft, Plus, CreditCard, ShieldCheck, LogIn, RefreshCw, Clock, Gift, Package } from 'lucide-react';
import { useAppContext } from '../contexts/AppContext';
import { useAuthContext, useWalletContext } from '../src/supabase/context-providers';
import { paymobService } from '../src/services/paymob';
import { walletService, orderService } from '../src/supabase/supabase-service';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

function Wallet() {
  const { t, language } = useAppContext();
  const { user } = useAuthContext();
  const { wallet, transactions, monthlyStats, loading, chargeWallet, refetch } = useWalletContext();
  const [amount, setAmount] = useState<number>(100);
  const [processing, setProcessing] = useState(false);
  const [convertingPoints, setConvertingPoints] = useState(false);
  const [pointsToConvert, setPointsToConvert] = useState(0);
  const [conversionHistory, setConversionHistory] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [pendingOrders, setPendingOrders] = useState<any[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [completedOrders, setCompletedOrders] = useState<any[]>([]);
  const [loadingCompletedOrders, setLoadingCompletedOrders] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      refetch();
      loadConversionHistory();
      loadPendingOrders();
      loadCompletedOrders();
    }
  }, [user, refetch]);

  const loadConversionHistory = async () => {
    if (!user) return;
    setLoadingHistory(true);
    try {
      const result = await walletService.getConversionHistory(user.id, 10);
      if (result.success) {
        setConversionHistory(result.data);
      }
    } catch (error) {
      console.error('Error loading conversion history:', error);
    } finally {
      setLoadingHistory(false);
    }
  };

  const loadPendingOrders = async () => {
    if (!user) return;
    setLoadingOrders(true);
    try {
      const result = await orderService.getPendingOrders(user.id);
      if (result.success) {
        setPendingOrders(result.data);
      }
    } catch (error) {
      console.error('Error loading pending orders:', error);
    } finally {
      setLoadingOrders(false);
    }
  };

  // جلب آخر عمليات الشراء المنفذة
  const loadCompletedOrders = async () => {
    if (!user) return;
    setLoadingCompletedOrders(true);
    try {
      const result = await orderService.getCompletedOrders(user.id, 10);
      if (result.success) {
        setCompletedOrders(result.data);
      }
    } catch (error) {
      console.error('Error loading completed orders:', error);
    } finally {
      setLoadingCompletedOrders(false);
    }
  };
 

  const handleMockRecharge = async () => {
    if (!user) return;
    setProcessing(true);
    const res = await chargeWallet(amount);
    if (res.success) {
      toast.success(language === 'ar' ? `تم شحن ${amount} ج.م بنجاح` : `Recharged ${amount} EGP successfully`);
    } else {
      toast.error(language === 'ar' ? 'فشل الشحن' : 'Recharge failed');
    }
    setProcessing(false);
  };

  const handlePaymobRecharge = async () => {
    if (!user) return;
    if (amount < 10) {
      toast.error(language === 'ar' ? 'أقل مبلغ للشحن هو 10 ج.م' : 'Minimum recharge is 10 EGP');
      return;
    }

    setProcessing(true);
    const toastId = toast.loading(language === 'ar' ? 'جاري الاتصال بـ Paymob...' : 'Connecting to Paymob...');

    try {
      // 1. Prepare data
      const orderId = `WALLET-${Date.now()}`;
      const customerData = {
        full_name: user.user_metadata?.full_name || 'Cybernav User',
        email: user.email || 'user@example.com',
        phone_number: user.phone || '01000000000'
      };

      // 2. Create Payment Intent
      const intentRes = await paymobService.createIntent(amount, orderId, customerData);

      if (intentRes.success && intentRes.checkoutUrl) {
        toast.success(language === 'ar' ? 'تم إنشاء طلب الدفع! جاري التحويل...' : 'Payment intent created! Redirecting...', { id: toastId });

        // Redirect to Paymob checkout
        // window.location.href = intentRes.checkoutUrl; 
        // For demo, we'll just show the link and success
        console.log('Checkout URL:', intentRes.checkoutUrl);

        toast.custom((t) => (
          <div className={`${t.visible ? 'animate-enter' : 'animate-leave'} max-w-md w-full bg-white shadow-lg rounded-lg pointer-events-auto flex ring-1 ring-black ring-opacity-5`}>
            <div className="flex-1 w-0 p-4">
              <div className="flex items-start">
                <div className="flex-shrink-0 pt-0.5">
                  <ShieldCheck className="h-10 w-10 text-green-500" />
                </div>
                <div className="ml-3 flex-1">
                  <p className="text-sm font-medium text-gray-900">
                    Paymob Ready
                  </p>
                  <p className="mt-1 text-sm text-gray-500">
                    Checkout URL Generated
                  </p>
                  <a
                    href={intentRes.checkoutUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 block text-xs text-blue-600 underline"
                  >
                    Click here to pay (Test Mode)
                  </a>
                </div>
              </div>
            </div>
            <div className="flex border-l border-gray-200">
              <button
                onClick={() => {
                  toast.dismiss(t.id);
                  handleMockRecharge(); // Auto-complete for demo
                }}
                className="w-full border border-transparent rounded-none rounded-r-lg p-4 flex items-center justify-center text-sm font-medium text-indigo-600 hover:text-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                Simulate Success
              </button>
            </div>
          </div>
        ), { duration: 8000 });

      } else {
        throw new Error(intentRes.error);
      }
    } catch (error: any) {
      console.error(error);
      toast.error(language === 'ar' ? `خطأ: ${error.message}` : `Error: ${error.message}`, { id: toastId });
    } finally {
      setProcessing(false);
    }
  };

  // تحويل النقاط إلى رصيد حقيقي
  const handleConvertPoints = async () => {
    if (!user || !pointsToConvert || pointsToConvert < 100) {
      toast.error(language === 'ar' ? 'الحد الأدنى للتحويل 100 نقطة' : 'Minimum conversion is 100 points');
      return;
    }

    if ((wallet?.points_balance || 0) < pointsToConvert) {
      toast.error(language === 'ar' ? 'لا توجد نقاط كافية' : 'Insufficient points');
      return;
    }

    setConvertingPoints(true);
    const loadingToast = toast.loading(language === 'ar' ? 'جاري تحويل النقاط...' : 'Converting points...');
    
    try {
      console.log('Starting conversion with:', { userId: user.id, points: pointsToConvert });
      
      // Call the database function to convert points
      const result = await walletService.convertPointsToBalance(user.id, pointsToConvert);
      
      console.log('Conversion result:', result);
      
      if (!result.success) {
        toast.dismiss(loadingToast);
        const errorMsg = result.error || (language === 'ar' ? 'فشل التحويل' : 'Conversion failed');
        console.error('Conversion error:', errorMsg);
        toast.error(errorMsg);
        setConvertingPoints(false);
        return;
      }

      const convertedAmount = result.amount_received || (pointsToConvert / 100);
      
      toast.dismiss(loadingToast);
      toast.success(language === 'ar' 
        ? `✨ تم تحويل ${result.points_converted} نقطة = ${convertedAmount} ج.م بنجاح!` 
        : `✨ Successfully converted ${result.points_converted} points = ${convertedAmount} EGP!`
      );
      
      // تحديث الحقول وإعادة تحميل البيانات
      setPointsToConvert(0);
      await refetch();
      await loadConversionHistory();
      
    } catch (error: any) {
      console.error('Conversion error:', error);
      toast.dismiss(loadingToast);
      toast.error(language === 'ar' ? 'فشل التحويل' : 'Conversion failed');
    } finally {
      setConvertingPoints(false);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-fruit-bg p-6 text-center">
        <div className="w-24 h-24 bg-white/5 rounded-[40px] flex items-center justify-center mb-8 border border-white/10">
          <WalletIcon size={48} className="text-white/20" />
        </div>
        <h2 className="text-3xl font-black text-white mb-4">
          {language === 'ar' ? 'المحفظة الرقمية' : 'Digital Wallet'}
        </h2>
        <p className="text-white/40 font-bold mb-10 max-w-xs mx-auto">
          {language === 'ar' ? 'يرجى تسجيل الدخول للوصول إلى محفظتك وإدارة رصيدك' : 'Please login to access your wallet and manage your balance'}
        </p>
        <button
          onClick={() => navigate('/login')}
          className="flex items-center gap-3 px-10 py-5 bg-fruit-primary text-white rounded-[24px] font-black text-lg hover:scale-105 active:scale-95 transition-all shadow-2xl shadow-fruit-primary/20"
        >
          <LogIn size={24} />
          {language === 'ar' ? 'تسجيل الدخول الآن' : 'Login Now'}
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-24 pb-32 px-6 bg-fruit-bg" dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <div className="max-w-2xl mx-auto">
        {/* Premium Balance Card */}
        <div className="relative group mb-10">
          <div className="absolute -inset-1 bg-gradient-to-r from-fruit-primary via-fruit-accent to-fruit-orange rounded-[42px] blur opacity-25 group-hover:opacity-50 transition duration-1000 group-hover:duration-200"></div>
          <div className="relative bg-fruit-surface/40 backdrop-blur-3xl p-10 rounded-[40px] border border-white/10 shadow-2xl overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-fruit-primary/10 rounded-full -translate-y-32 translate-x-32 blur-3xl" />

            <div className="flex flex-col items-center justify-center text-center">
              <p className="text-fruit-primary text-xs font-black uppercase tracking-[0.3em] mb-4">
                {t.btsAwards}
              </p>

              <div className="flex items-baseline gap-3 mb-2">
                <h1 className="text-7xl font-black text-white">{wallet?.points_balance || 0}</h1>
                <span className="text-2xl text-white/40 font-black">{language === 'ar' ? 'نقطة' : 'pts'}</span>
              </div>

              <div className="px-6 py-2 bg-white/5 rounded-full border border-white/10 backdrop-blur-md">
                <p className="text-white/60 font-black flex items-center gap-2">
                  <span className="text-white/40">{language === 'ar' ? 'تساوي:' : 'Equals:'}</span>
                  <span className="text-fruit-primary text-xl">{((wallet?.points_balance || 0) / 100).toFixed(2)}</span>
                  <span className="text-xs">{t.egp}</span>
                </p>
              </div>

              <div className="mt-10 w-full grid grid-cols-2 gap-4">
                <div className="p-4 bg-white/5 rounded-3xl border border-white/5 text-center">
                  <p className="text-[10px] text-white/30 font-black uppercase tracking-widest mb-1">{language === 'ar' ? 'الرصيد النقدي' : 'Cash Balance'}</p>
                  <p className="text-2xl font-black text-white">{(wallet?.balance || 0).toFixed(2)} <span className="text-[10px] text-white/40">{t.egp}</span></p>
                </div>
                <div className="p-4 bg-white/5 rounded-3xl border border-white/5 text-center">
                  <p className="text-[10px] text-white/30 font-black uppercase tracking-widest mb-1">{language === 'ar' ? 'قيمة المكافآت' : 'Rewards Value'}</p>
                  <p className="text-2xl font-black text-fruit-primary">{((wallet?.points_balance || 0) / 100).toFixed(2)} <span className="text-[10px] text-white/40">{t.egp}</span></p>
                </div>
              </div>
            </div>

            {/* Convert Points to Balance Section */}
            <div className="mt-8 p-6 bg-white/5 rounded-[32px] border border-white/10">
              <div className="flex items-center justify-between mb-4">
                <span className="text-white/40 text-[10px] font-black uppercase tracking-widest">
                  {language === 'ar' ? 'تحويل النقاط إلى رصيد' : 'Convert Points to Balance'}
                </span>
                <Gift size={18} className="text-fruit-primary" />
              </div>
              
              <div className="space-y-3">
                <div>
                  <label className="text-white/60 text-xs font-bold block mb-2">
                    {language === 'ar' ? 'عدد النقاط (الحد الأدنى: 100)' : 'Number of Points (Min: 100)'}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min="100"
                      step="100"
                      max={wallet?.points_balance || 0}
                      value={pointsToConvert}
                      onChange={(e) => setPointsToConvert(Math.max(0, parseInt(e.target.value) || 0))}
                      className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white font-bold placeholder-white/20 focus:bg-white/10 focus:border-fruit-primary outline-none"
                      placeholder={language === 'ar' ? 'أدخل عدد النقاط' : 'Enter points'}
                    />
                    <button
                      onClick={() => setPointsToConvert(Math.floor((wallet?.points_balance || 0) / 100) * 100)}
                      className="px-4 py-3 bg-white/10 hover:bg-white/20 rounded-xl text-white/60 hover:text-white font-bold text-sm transition-all"
                      title={language === 'ar' ? 'استخدم الكل' : 'Use all'}
                    >
                      .
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-center py-3 bg-white/5 rounded-xl border border-white/10">
                  <div>
                    <p className="text-white/40 text-xs font-bold">{language === 'ar' ? 'النقاط' : 'Points'}</p>
                    <p className="text-xl font-black text-white mt-1">{pointsToConvert}</p>
                  </div>
                  <div>
                    <p className="text-white/40 text-xs font-bold">{language === 'ar' ? 'سيصبح' : 'Becomes'}</p>
                    <p className="text-xl font-black text-fruit-primary mt-1">{(pointsToConvert / 100).toFixed(2)} {t.egp}</p>
                  </div>
                </div>

                <button
                  onClick={handleConvertPoints}
                  disabled={convertingPoints || pointsToConvert < 100 || (wallet?.points_balance || 0) < pointsToConvert}
                  className="w-full py-3 bg-fruit-primary hover:bg-fruit-primary/90 disabled:bg-white/10 disabled:text-white/30 text-black font-black rounded-xl transition-all flex items-center justify-center gap-2"
                >
                  <Gift size={18} />
                  {convertingPoints 
                    ? (language === 'ar' ? 'جاري التحويل...' : 'Converting...') 
                    : (language === 'ar' ? 'تحويل إلى رصيد' : 'Convert to Balance')}
                </button>

                <p className="text-[10px] text-white/20 text-center font-bold">
                  {language === 'ar' 
                    ? '100 نقطة = 1 ج.م | النقاط المتاحة: ' + (wallet?.points_balance || 0)
                    : '100 points = 1 EGP | Available points: ' + (wallet?.points_balance || 0)}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Transactions Section */}
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-3xl font-black text-white">{language === 'ar' ? 'آخر العمليات' : 'Recent Transactions'}</h2>
          <div className="p-2 bg-white/5 rounded-xl border border-white/10 text-white/40">
            <RefreshCw size={18} className={loading ? 'animate-spin' : ''} onClick={refetch} />
          </div>
        </div>

        <div className="space-y-4">
          {loading ? (
            <div className="flex flex-col items-center py-20 gap-4">
              <div className="w-12 h-12 border-4 border-fruit-primary border-t-transparent rounded-full animate-spin"></div>
              <p className="text-white/20 font-bold text-sm">جاري التحديث...</p>
            </div>
          ) : transactions && transactions.length > 0 ? (
            transactions.map((tx) => (
              <div key={tx.id} className="relative group">
                <div className="absolute -inset-0.5 bg-gradient-to-r from-fruit-primary/20 to-transparent rounded-[32px] blur opacity-0 group-hover:opacity-100 transition duration-500"></div>
                <div className="relative bg-fruit-surface/40 backdrop-blur-xl p-6 rounded-[30px] border border-white/5 flex items-center justify-between hover:bg-white/5 transition-all">
                  <div className="flex items-center gap-5">
                    <div className={`p-4 rounded-2xl ${tx.transaction_type === 'charge' || tx.metadata?.is_points ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'}`}>
                      {tx.transaction_type === 'charge' || tx.metadata?.is_points ? <ArrowDownLeft size={24} /> : <ArrowUpRight size={24} />}
                    </div>
                    <div>
                      <p className="text-white font-black text-lg">
                        {tx.description || (tx.transaction_type === 'charge' ? (language === 'ar' ? 'شحن رصيد' : 'Deposit') : (language === 'ar' ? 'دفع طلب' : 'Payment'))}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <Clock size={12} className="text-white/20" />
                        <p className="text-white/30 text-xs font-bold">{new Date(tx.created_at).toLocaleDateString(language === 'ar' ? 'ar-EG' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={`font-black text-2xl ${tx.transaction_type === 'charge' || tx.metadata?.is_points ? 'text-green-500' : 'text-red-500'}`}>
                      {tx.transaction_type === 'charge' || tx.metadata?.is_points ? '+' : '-'}{tx.amount}
                      <span className="text-[10px] ml-1 opacity-60">{tx.metadata?.is_points ? (language === 'ar' ? 'نقطة' : 'pts') : t.egp}</span>
                    </p>
                    <p className="text-[10px] text-white/20 font-black uppercase tracking-widest">
                      {tx.metadata?.is_points ? (language === 'ar' ? 'نقاط أطيب' : 'ATYAB PTS') : tx.transaction_type}
                    </p>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-24 bg-white/5 rounded-[40px] border border-dashed border-white/10">
              <ShieldCheck size={64} className="mx-auto text-white/5 mb-6" />
              <h3 className="text-white/40 font-black text-xl">{language === 'ar' ? 'لا توجد عمليات بعد' : 'No transactions yet'}</h3>
            </div>
          )}

          {/* عرض آخر عمليات الشراء المنفذة */}
          <div className="mt-8">
            <h2 className="text-2xl font-black text-white mb-4">{language === 'ar' ? 'آخر عمليات الشراء من طلباتي' : 'Recent Purchases'}</h2>
            {loadingCompletedOrders ? (
              <div className="flex flex-col items-center py-10 gap-4">
                <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                <p className="text-white/20 font-bold text-sm">{language === 'ar' ? 'جاري التحميل...' : 'Loading...'}</p>
              </div>
            ) : completedOrders && completedOrders.length > 0 ? (
              completedOrders.map((order) => (
                <div key={order.id} className="relative group">
                  <div className="absolute -inset-0.5 bg-gradient-to-r from-blue-500/20 to-transparent rounded-[32px] blur opacity-0 group-hover:opacity-100 transition duration-500"></div>
                  <div className="relative bg-fruit-surface/40 backdrop-blur-xl p-6 rounded-[30px] border border-white/5 flex items-center justify-between hover:bg-white/5 transition-all cursor-pointer" onClick={() => navigate('/orders')}>
                    <div className="flex items-center gap-5">
                      <div className="p-4 rounded-2xl bg-blue-500/10 text-blue-500">
                        <Package size={24} />
                      </div>
                      <div>
                        <p className="text-white font-black text-lg">
                          {order.order_number || `Order #${order.id.slice(0, 8)}`}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <Clock size={12} className="text-white/20" />
                          <p className="text-white/30 text-xs font-bold">
                            {new Date(order.created_at).toLocaleDateString(language === 'ar' ? 'ar-EG' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' })}
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-white font-black text-lg">
                        {order.total_amount}
                        <span className="text-[10px] ml-2 text-white/60">{t.egp}</span>
                      </p>
                      <p className="text-[10px] font-black uppercase tracking-widest mt-1 text-blue-500">
                        {language === 'ar' ? 'تم الشراء' : 'Purchased'}
                      </p>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-10 bg-white/5 rounded-[40px] border border-dashed border-white/10">
                <ShieldCheck size={48} className="mx-auto text-white/5 mb-4" />
                <h3 className="text-white/40 font-black text-lg">{language === 'ar' ? 'لا توجد عمليات شراء بعد' : 'No purchases yet'}</h3>
              </div>
            )}
          </div>
        </div>

        {/* Pending Orders Section */}
        <div className="flex items-center justify-between mb-8 mt-16">
          <h2 className="text-3xl font-black text-white">{language === 'ar' ? 'طلباتك المعلقة' : 'Your Pending Orders'}</h2>
          <div className="p-2 bg-white/5 rounded-xl border border-white/10 text-white/40 cursor-pointer hover:text-white/60" onClick={loadPendingOrders}>
            <RefreshCw size={18} className={loadingOrders ? 'animate-spin' : ''} />
          </div>
        </div>

        <div className="space-y-4">
          {loadingOrders ? (
            <div className="flex flex-col items-center py-20 gap-4">
              <div className="w-12 h-12 border-4 border-fruit-primary border-t-transparent rounded-full animate-spin"></div>
              <p className="text-white/20 font-bold text-sm">{language === 'ar' ? 'جاري التحديث...' : 'Loading...'}</p>
            </div>
          ) : pendingOrders && pendingOrders.length > 0 ? (
            pendingOrders.map((order) => (
              <div key={order.id} className="relative group">
                <div className="absolute -inset-0.5 bg-gradient-to-r from-blue-500/20 to-transparent rounded-[32px] blur opacity-0 group-hover:opacity-100 transition duration-500"></div>
                <div className="relative bg-fruit-surface/40 backdrop-blur-xl p-6 rounded-[30px] border border-white/5 flex items-center justify-between hover:bg-white/5 transition-all cursor-pointer" onClick={() => navigate('/orders')}>
                  <div className="flex items-center gap-5">
                    <div className="p-4 rounded-2xl bg-blue-500/10 text-blue-500">
                      <Package size={24} />
                    </div>
                    <div>
                      <p className="text-white font-black text-lg">
                        {order.order_number || `Order #${order.id.slice(0, 8)}`}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <Clock size={12} className="text-white/20" />
                        <p className="text-white/30 text-xs font-bold">
                          {new Date(order.created_at).toLocaleDateString(language === 'ar' ? 'ar-EG' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-white font-black text-lg">
                      {order.total_amount} 
                      <span className="text-[10px] ml-2 text-white/60">{t.egp}</span>
                    </p>
                    <p className={`text-[10px] font-black uppercase tracking-widest mt-1 ${
                      order.status === 'pending' ? 'text-yellow-500' :
                      order.status === 'processing' ? 'text-blue-500' :
                      'text-purple-500'
                    }`}>
                      {order.status === 'pending' 
                        ? (language === 'ar' ? '⏳ معلق' : '⏳ Pending')
                        : order.status === 'processing'
                        ? (language === 'ar' ? '🔄 قيد المعالجة' : '🔄 Processing')
                        : (language === 'ar' ? '📦 معبأ' : '📦 Packed')}
                    </p>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-20 bg-white/5 rounded-[40px] border border-dashed border-white/10">
              <Package size={64} className="mx-auto text-white/5 mb-6" />
              <h3 className="text-white/40 font-black text-xl">{language === 'ar' ? 'لا توجد طلبات معلقة' : 'No pending orders'}</h3>
            </div>
          )}
        </div>

        {/* Conversion History Section */}
        <div className="flex items-center justify-between mb-8 mt-16">
          <h2 className="text-3xl font-black text-white">{language === 'ar' ? 'سجل تحويلات النقاط' : 'Conversion History'}</h2>
          <div className="p-2 bg-white/5 rounded-xl border border-white/10 text-white/40 cursor-pointer hover:text-white/60" onClick={loadConversionHistory}>
            <RefreshCw size={18} className={loadingHistory ? 'animate-spin' : ''} />
          </div>
        </div>

        <div className="space-y-4">
          {loadingHistory ? (
            <div className="flex flex-col items-center py-20 gap-4">
              <div className="w-12 h-12 border-4 border-fruit-primary border-t-transparent rounded-full animate-spin"></div>
              <p className="text-white/20 font-bold text-sm">{language === 'ar' ? 'جاري التحديث...' : 'Loading...'}</p>
            </div>
          ) : conversionHistory && conversionHistory.length > 0 ? (
            conversionHistory.map((conversion) => (
              <div key={conversion.id} className="relative group">
                <div className="absolute -inset-0.5 bg-gradient-to-r from-orange-500/20 to-transparent rounded-[32px] blur opacity-0 group-hover:opacity-100 transition duration-500"></div>
                <div className="relative bg-fruit-surface/40 backdrop-blur-xl p-6 rounded-[30px] border border-white/5 flex items-center justify-between hover:bg-white/5 transition-all">
                  <div className="flex items-center gap-5">
                    <div className="p-4 rounded-2xl bg-orange-500/10 text-orange-500">
                      <Gift size={24} />
                    </div>
                    <div>
                      <p className="text-white font-black text-lg">
                        {language === 'ar' ? 'تحويل نقاط' : 'Points Conversion'}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <Clock size={12} className="text-white/20" />
                        <p className="text-white/30 text-xs font-bold">
                          {new Date(conversion.created_at).toLocaleDateString(language === 'ar' ? 'ar-EG' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-white font-black text-lg">
                      {conversion.points_converted} 
                      <span className="text-[10px] ml-2 text-orange-500">
                        {language === 'ar' ? 'نقطة' : 'pts'} → {conversion.amount_received} {t.egp}
                      </span>
                    </p>
                    <p className={`text-[10px] font-black uppercase tracking-widest mt-1 ${conversion.status === 'completed' ? 'text-green-500' : 'text-yellow-500'}`}>
                      {conversion.status === 'completed' 
                        ? (language === 'ar' ? '✓ مكتملة' : '✓ Completed')
                        : (language === 'ar' ? '⏳ معلقة' : '⏳ Pending')}
                    </p>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-20 bg-white/5 rounded-[40px] border border-dashed border-white/10">
              <Gift size={64} className="mx-auto text-white/5 mb-6" />
              <h3 className="text-white/40 font-black text-xl">{language === 'ar' ? 'لا توجد تحويلات بعد' : 'No conversions yet'}</h3>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
export default Wallet;
