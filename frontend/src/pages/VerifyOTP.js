import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { Loader2, Mail, Clock } from 'lucide-react';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

export const VerifyOTP = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [timer, setTimer] = useState(60);
  const [canResend, setCanResend] = useState(false);
  const email = location.state?.email;

  useEffect(() => {
    if (!email) {
      navigate('/signup');
    }
  }, [email, navigate]);

  useEffect(() => {
    if (timer > 0) {
      const interval = setInterval(() => {
        setTimer((prev) => prev - 1);
      }, 1000);
      return () => clearInterval(interval);
    } else {
      setCanResend(true);
    }
  }, [timer]);

  const handleVerify = async () => {
    if (otp.length !== 6) {
      toast.error('Please enter a 6-digit OTP');
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post(`${API_URL}/auth/verify-otp`, null, {
        params: { email, otp }
      });
      
      toast.success(response.data.message);
      login(response.data.token, null);
      navigate('/complete-profile');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Verification failed');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setResendLoading(true);
    try {
      await axios.post(`${API_URL}/auth/resend-otp`, null, {
        params: { email, purpose: 'verification' }
      });
      
      toast.success('OTP sent successfully');
      setTimer(60);
      setCanResend(false);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to resend OTP');
    } finally {
      setResendLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background: 'linear-gradient(135deg, #e0f7fa 0%, #b2ebf2 50%, #80deea 100%)' }}>
      <div className="w-full max-w-md backdrop-blur-xl bg-white/80 p-8 rounded-2xl shadow-2xl border border-white/50">
        <div className="text-center mb-8">
          <Mail className="w-12 h-12 mx-auto mb-3 text-cyan-600" />
          <h1 className="text-3xl font-bold" style={{ fontFamily: 'Space Grotesk, sans-serif', color: '#006064' }}>Verify Your Email</h1>
          <p className="text-cyan-700 mt-2">Enter the 6-digit code sent to</p>
          <p className="text-cyan-900 font-semibold mt-1">{email}</p>
        </div>
        
        <div className="space-y-6">
          <div className="flex justify-center" data-testid="otp-input-container">
            <InputOTP maxLength={6} value={otp} onChange={setOtp}>
              <InputOTPGroup>
                <InputOTPSlot index={0} data-testid="otp-slot-0" />
                <InputOTPSlot index={1} data-testid="otp-slot-1" />
                <InputOTPSlot index={2} data-testid="otp-slot-2" />
                <InputOTPSlot index={3} data-testid="otp-slot-3" />
                <InputOTPSlot index={4} data-testid="otp-slot-4" />
                <InputOTPSlot index={5} data-testid="otp-slot-5" />
              </InputOTPGroup>
            </InputOTP>
          </div>
          
          <div className="flex items-center justify-center gap-2 text-sm text-cyan-800" data-testid="timer-display">
            <Clock className="w-4 h-4" />
            {canResend ? (
              <span>You can now resend OTP</span>
            ) : (
              <span>Resend OTP in {timer}s</span>
            )}
          </div>
          
          <Button
            onClick={handleVerify}
            data-testid="verify-otp-button"
            disabled={loading || otp.length !== 6}
            className="w-full bg-cyan-600 hover:bg-cyan-700 text-white font-semibold py-6 rounded-xl"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Verify OTP'}
          </Button>
          
          <Button
            onClick={handleResend}
            data-testid="resend-otp-button"
            disabled={!canResend || resendLoading}
            variant="outline"
            className="w-full border-cyan-600 text-cyan-600 hover:bg-cyan-50 py-6 rounded-xl"
          >
            {resendLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Resend OTP'}
          </Button>
        </div>
      </div>
    </div>
  );
};