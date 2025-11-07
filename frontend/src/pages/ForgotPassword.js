import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { toast } from 'sonner';
import { Loader2, KeyRound, Clock } from 'lucide-react';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

export const ForgotPassword = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [timer, setTimer] = useState(60);
  const [canResend, setCanResend] = useState(false);

  useEffect(() => {
    if (step === 2 && timer > 0) {
      const interval = setInterval(() => {
        setTimer((prev) => prev - 1);
      }, 1000);
      return () => clearInterval(interval);
    } else if (timer === 0) {
      setCanResend(true);
    }
  }, [timer, step]);

  const handleSendOTP = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      await axios.post(`${API_URL}/auth/forgot-password`, { email });
      toast.success('OTP sent to your email');
      setStep(2);
      setTimer(60);
      setCanResend(false);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setLoading(true);
    try {
      await axios.post(`${API_URL}/auth/resend-otp`, null, {
        params: { email, purpose: 'password_reset' }
      });
      toast.success('OTP sent successfully');
      setTimer(60);
      setCanResend(false);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to resend OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      await axios.post(`${API_URL}/auth/reset-password`, {
        email,
        otp,
        new_password: newPassword
      });
      
      toast.success('Password reset successful!');
      navigate('/login');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Password reset failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background: 'linear-gradient(135deg, #e0f7fa 0%, #b2ebf2 50%, #80deea 100%)' }}>
      <div className="w-full max-w-md backdrop-blur-xl bg-white/80 p-8 rounded-2xl shadow-2xl border border-white/50">
        <div className="text-center mb-8">
          <KeyRound className="w-12 h-12 mx-auto mb-3 text-cyan-600" />
          <h1 className="text-3xl font-bold" style={{ fontFamily: 'Space Grotesk, sans-serif', color: '#006064' }}>Reset Password</h1>
          <p className="text-cyan-700 mt-2">
            {step === 1 ? 'Enter your email to receive OTP' : step === 2 ? 'Enter the OTP sent to your email' : 'Create a new password'}
          </p>
        </div>
        
        {step === 1 && (
          <form onSubmit={handleSendOTP} className="space-y-5">
            <div data-testid="forgot-password-email-field">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                data-testid="forgot-password-email-input"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>
            
            <Button
              type="submit"
              data-testid="send-otp-button"
              disabled={loading}
              className="w-full bg-cyan-600 hover:bg-cyan-700 text-white font-semibold py-6 rounded-xl"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Send OTP'}
            </Button>
          </form>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <div className="flex justify-center" data-testid="reset-otp-input-container">
              <InputOTP maxLength={6} value={otp} onChange={setOtp}>
                <InputOTPGroup>
                  <InputOTPSlot index={0} data-testid="reset-otp-slot-0" />
                  <InputOTPSlot index={1} data-testid="reset-otp-slot-1" />
                  <InputOTPSlot index={2} data-testid="reset-otp-slot-2" />
                  <InputOTPSlot index={3} data-testid="reset-otp-slot-3" />
                  <InputOTPSlot index={4} data-testid="reset-otp-slot-4" />
                  <InputOTPSlot index={5} data-testid="reset-otp-slot-5" />
                </InputOTPGroup>
              </InputOTP>
            </div>
            
            <div className="flex items-center justify-center gap-2 text-sm text-cyan-800" data-testid="reset-timer-display">
              <Clock className="w-4 h-4" />
              {canResend ? (
                <span>You can now resend OTP</span>
              ) : (
                <span>Resend OTP in {timer}s</span>
              )}
            </div>

            <form onSubmit={handleResetPassword} className="space-y-4">
              <div data-testid="new-password-field">
                <Label htmlFor="newPassword">New Password</Label>
                <Input
                  id="newPassword"
                  type="password"
                  data-testid="new-password-input"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 8 chars, 1 uppercase, 1 digit"
                />
              </div>
              
              <div data-testid="confirm-new-password-field">
                <Label htmlFor="confirmPassword">Confirm Password</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  data-testid="confirm-new-password-input"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                />
              </div>
              
              <Button
                type="submit"
                data-testid="reset-password-submit-button"
                disabled={loading || otp.length !== 6}
                className="w-full bg-cyan-600 hover:bg-cyan-700 text-white font-semibold py-6 rounded-xl"
              >
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Reset Password'}
              </Button>
            </form>
            
            <Button
              onClick={handleResend}
              data-testid="resend-reset-otp-button"
              disabled={!canResend || loading}
              variant="outline"
              className="w-full border-cyan-600 text-cyan-600 hover:bg-cyan-50 py-6 rounded-xl"
            >
              Resend OTP
            </Button>
          </div>
        )}
        
        <div className="mt-6 text-center">
          <button
            onClick={() => navigate('/login')}
            data-testid="back-to-login-button"
            className="text-sm text-cyan-600 hover:underline"
          >
            Back to Login
          </button>
        </div>
      </div>
    </div>
  );
};