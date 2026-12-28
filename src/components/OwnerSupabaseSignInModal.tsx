import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, Mail, ShieldCheck, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { getNetworkErrorMessage } from '../utils/network';

interface OwnerSupabaseSignInModalProps {
  isOpen: boolean;
  defaultEmail?: string;
  onClose: () => void;
  onSignedIn: (email: string) => Promise<void>;
}

export const OwnerSupabaseSignInModal: React.FC<OwnerSupabaseSignInModalProps> = ({
  isOpen,
  defaultEmail = '',
  onClose,
  onSignedIn,
}) => {
  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setEmail(defaultEmail);
      setPassword('');
      setShowPassword(false);
      setError('');
    }
  }, [defaultEmail, isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Supabase Owner Sign In"
    >
      <div className="glass-card modal-panel" style={{ width: 'min(440px, 100%)' }}>
        <div className="owner-studio-heading">
          <div className="owner-ads-title">
            <div className="brand-cube" style={{ width: 40, height: 40 }}>
              <ShieldCheck size={20} />
            </div>
            <div>
              <h2>Sign in to Owner Mode</h2>
              <p>Please sign in again before opening Owner Mode.</p>
            </div>
          </div>
          <button type="button" className="btn-glass" onClick={onClose} aria-label="Close owner sign in">
            <X size={18} />
          </button>
        </div>

        <form
          onSubmit={async (event) => {
            event.preventDefault();
            const cleanEmail = email.trim().toLowerCase();
            if (!/^[a-z0-9._%+-]+@gmail\.com$/i.test(cleanEmail)) {
              setError('Enter a valid Gmail address.');
              return;
            }
            if (!password) {
              setError('Enter your password.');
              return;
            }
            if (!supabase) {
              setError('Supabase is not configured.');
              return;
            }

            setError('');
            setIsSubmitting(true);
            try {
              const { data, error: signInError } =
                await supabase.auth.signInWithPassword({
                  email: cleanEmail,
                  password,
                });
              if (signInError) {
                console.error('Supabase owner sign-in failed.', signInError);
                setError(getNetworkErrorMessage(signInError, 'Could not sign in.'));
                return;
              }
              if (!data.session) {
                setError('Supabase did not create a valid session. Please try again.');
                return;
              }
              await onSignedIn(cleanEmail);
            } catch (signInException) {
              console.error('Supabase owner sign-in exception.', signInException);
              setError(
                getNetworkErrorMessage(
                  signInException,
                  'Could not sign in to Supabase. Please try again.'
                )
              );
            } finally {
              setIsSubmitting(false);
            }
          }}
        >
          <div className="field-group">
            <label className="field-label" htmlFor="owner-supabase-email">Gmail Address</label>
            <div className="input-wrap">
              <Mail size={18} className="input-icon" />
              <input
                id="owner-supabase-email"
                type="email"
                className="glass-input"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setError('');
                }}
                placeholder="yourname@gmail.com"
                autoComplete="email"
                required
                autoFocus
              />
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="owner-supabase-password">Password</label>
            <div className="input-wrap">
              <Lock size={18} className="input-icon" />
              <input
                id="owner-supabase-password"
                type={showPassword ? 'text' : 'password'}
                className="glass-input"
                style={{ paddingRight: '44px' }}
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setError('');
                }}
                placeholder="Enter your password"
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((previous) => !previous)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                style={{
                  position: 'absolute',
                  right: 12,
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: 'var(--text-muted)',
                  display: 'inline-flex',
                  padding: 4,
                }}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {error && <div role="alert" className="ad-form-error">{error}</div>}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: 16 }}>
            <button type="button" className="btn-glass" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={isSubmitting}>
              <ShieldCheck size={17} />
              <span>{isSubmitting ? 'Signing In...' : 'Sign In & Open Owner Mode'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
