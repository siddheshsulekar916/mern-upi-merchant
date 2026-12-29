import { useEffect, useState } from 'react';
import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export default function App() {
  const [amount, setAmount] = useState(100);
  const [loading, setLoading] = useState(false);
  const [health, setHealth] = useState('checking');
  const [transactions, setTransactions] = useState([]);
  const [statusMessage, setStatusMessage] = useState('');

  const fetchHealth = async () => {
    try {
      const { data } = await axios.get(`${API_URL}/health`);
      setHealth(data.status === 'healthy' ? 'healthy' : 'degraded');
    } catch {
      setHealth('down');
    }
  };

  const fetchTransactions = async () => {
    try {
      const { data } = await axios.get(`${API_URL}/api/payments/recent`);
      setTransactions(data);
    } catch (err) {
      console.error('Failed to load transactions', err);
    }
  };

  useEffect(() => {
    fetchHealth();
    fetchTransactions();
    const timer = setInterval(fetchHealth, 15000);
    return () => clearInterval(timer);
  }, []);

  const handlePayment = async () => {
    setLoading(true);
    setStatusMessage('');

    try {
      const { data } = await axios.post(`${API_URL}/api/payments/create-order`, {
        amountInRupees: Number(amount),
      });

      const options = {
        key: data.keyId,
        amount: data.order.amount,
        currency: data.order.currency,
        name: 'MERN UPI Merchant',
        description: 'DevOps Telemetry Test Transaction',
        order_id: data.order.id,
        handler: async (response) => {
          try {
            const verifyRes = await axios.post(`${API_URL}/api/payments/verify`, {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });

            if (verifyRes.data.verified) {
              setStatusMessage(`Payment verified: ${response.razorpay_payment_id}`);
              fetchTransactions();
            }
          } catch {
            setStatusMessage('Payment signature verification failed.');
          }
        },
        prefill: {
          name: 'Test Customer',
          email: 'test@example.com',
          contact: '9999999999',
        },
        theme: { color: '#2563eb' },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', (res) => {
        setStatusMessage(`Payment failed: ${res.error.description}`);
        fetchTransactions();
      });
      rzp.open();
    } catch {
      setStatusMessage('Could not create order. Check if backend is running.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10">
      <div className="max-w-5xl mx-auto space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">MERN UPI Merchant Portal</h1>
            <p className="text-sm text-slate-400">Razorpay Test Mode + Live Telemetry Feed</p>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-medium ${health === 'healthy'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                : health === 'checking'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                  : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
              }`}
          >
            Backend: {health.toUpperCase()}
          </span>
        </header>

        <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-semibold">Initiate Test Payment</h2>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="number"
              min="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-40 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100 focus:outline-none focus:border-blue-500"
            />
            <button
              onClick={handlePayment}
              disabled={loading || health !== 'healthy'}
              className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 font-medium transition"
            >
              {loading ? 'Creating Order...' : `Pay ₹${amount}`}
            </button>
            <button
              onClick={fetchTransactions}
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm transition"
            >
              Refresh Feed
            </button>
          </div>
          <p className="text-xs text-slate-400">
            In Razorpay Test Mode UPI, use <code className="text-slate-200">success@razorpay</code> to simulate success or <code className="text-slate-200">failure@razorpay</code> to simulate failure.
          </p>
          {statusMessage && (
            <div className="p-3 rounded-lg bg-slate-950 border border-slate-700 text-sm text-emerald-300">
              {statusMessage}
            </div>
          )}
        </section>

        <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-semibold">Recent Transactions</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 pr-4">Order ID</th>
                  <th className="py-2 pr-4">Payment ID</th>
                  <th className="py-2 pr-4">Amount</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {transactions.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="py-4 text-slate-500">
                      No transactions yet.
                    </td>
                  </tr>
                ) : (
                  transactions.map((tx) => (
                    <tr key={tx._id}>
                      <td className="py-2 pr-4 font-mono text-xs">{tx.razorpayOrderId}</td>
                      <td className="py-2 pr-4 font-mono text-xs">{tx.razorpayPaymentId || '—'}</td>
                      <td className="py-2 pr-4">₹{(tx.amountPaise / 100).toFixed(2)}</td>
                      <td className="py-2 pr-4">
                        <span
                          className={`px-2 py-0.5 rounded text-xs font-medium ${tx.status === 'CAPTURED'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : tx.status === 'FAILED'
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-slate-700 text-slate-300'
                            }`}
                        >
                          {tx.status}
                        </span>
                      </td>
                      <td className="py-2 pr-4 text-slate-400">{tx.latencyMs} ms</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}