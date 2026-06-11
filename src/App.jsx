import React, { useState, useEffect, useCallback, useRef } from 'react';

// --- ACCESS SUPABASE VIA THE CDN ---
const { createClient } = window.supabase;
const supabaseUrl = 'https://qfmpynhrgzplidmbetal.supabase.co';
const supabaseAnonKey =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFmbXB5bmhyZ3pwbGlkbWJldGFsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA5OTY5NDQsImV4cCI6MjA5NjU3Mjk0NH0._4oAk6Jt1Ty12OuTWdZiIKF4ZV19F3s1tHDmc1pA1Cc';
const supabase = createClient(supabaseUrl, supabaseAnonKey);

const JOB_TYPES = ['Remote', 'Hybrid', 'On-site'];

export default function App() {
  const [theme, setTheme] = useState('dark');
  const [step, setStep] = useState(-2); // -2: Login, 0: Create, -1: Verify, 1: Full Form, 4: Success
  const [saveStatus, setSaveStatus] = useState('All progress saved securely');

  // Auth & Verification States
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [verificationCodeInput, setVerificationCodeInput] = useState('');
  const [generatedCode, setGeneratedCode] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);

  // Questionnaire States
  const [searchQuery, setSearchQuery] = useState('');
  const [apiResults, setApiResults] = useState([]);
  const [isLoadingApi, setIsLoadingApi] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [isUnemployed, setIsUnemployed] = useState(false);
  const [exclusionQuery, setExclusionQuery] = useState('');
  const [exclusionApiResults, setExclusionApiResults] = useState([]);
  const [isLoadingExclusionApi, setIsLoadingExclusionApi] = useState(false);
  const [isSearchingExclusions, setIsSearchingExclusions] = useState(false);
  const [excludedCompanies, setExcludedCompanies] = useState([]);

  // Compensation States
  const [desiredSalaryMin, setDesiredSalaryMin] = useState(10000);
  const [desiredSalaryMax, setDesiredSalaryMax] = useState(10000);
  const [salaryTouched, setSalaryTouched] = useState({
    min: false,
    max: false,
  });
  const [mostDesired, setMostDesired] = useState('');
  const [secondDesired, setSecondDesired] = useState('');
  const [leastDesired, setLeastDesired] = useState('');
  const [maxCommuteMiles, setMaxCommuteMiles] = useState(null);
  const [maxHybridDaysIndex, setMaxHybridDaysIndex] = useState(null);
  const hybridDayOptions = [
    '1 day',
    '2 days or less',
    '3 days or less',
    '4 days or less',
  ];

  const [resumeFile, setResumeFile] = useState(null);
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [assetUrl1, setAssetUrl1] = useState('');
  const [assetUrl2, setAssetUrl2] = useState('');

  const [formData, setFormData] = useState({
    email: '',
    password: '',
    firstName: '',
    lastName: '',
    cellPhone: '',
    currentEmployer: '',
    education: '',
  });

  // --- LOGO HOME LOGIC ---
  const handleLogoClick = () => {
    if (step < 1) setStep(-2);
    else setStep(1);
  };

  // --- VALIDATIONS ---
  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email);
  const isPhoneValid = formData.cellPhone.length === 10;
  const pwd = formData.password;
  const passwordValidations = {
    length: pwd.length >= 8,
    upper: /[A-Z]/.test(pwd),
    lower: /[a-z]/.test(pwd),
    special: /[!@#$%^&*(),.?":{}|<>]/.test(pwd),
  };
  const isPasswordValid = Object.values(passwordValidations).every(Boolean);

  const searchTimeout = useRef(null);
  const fetchCompanies = async (query, target) => {
    if (!query || query.length < 2) {
      if (target === 'primary') setApiResults([]);
      else setExclusionApiResults([]);
      return;
    }
    if (target === 'primary') setIsLoadingApi(true);
    else setIsLoadingExclusionApi(true);
    try {
      const res = await fetch(
        `https://autocomplete.clearbit.com/v1/companies/suggest?query=${query}`
      );
      const data = await res.json();
      const names = data.map((item) => item.name);
      if (target === 'primary') setApiResults(names);
      else setExclusionApiResults(names);
    } catch (e) {
      console.error('API Error', e);
    } finally {
      setIsLoadingApi(false);
      setIsLoadingExclusionApi(false);
    }
  };

  const handleSearchChange = (val) => {
    setSearchQuery(val);
    update('currentEmployer', val);
    setIsSearching(true);
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    searchTimeout.current = setTimeout(
      () => fetchCompanies(val, 'primary'),
      400
    );
  };

  const handleExclusionChange = (val) => {
    setExclusionQuery(val);
    setIsSearchingExclusions(true);
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    searchTimeout.current = setTimeout(
      () => fetchCompanies(val, 'exclusion'),
      400
    );
  };

  const addExclusion = (company) => {
    if (!excludedCompanies.includes(company))
      setExcludedCompanies([...excludedCompanies, company]);
    setExclusionQuery('');
    setExclusionApiResults([]);
    setIsSearchingExclusions(false);
  };

  const removeExclusion = (company) =>
    setExcludedCompanies(excludedCompanies.filter((c) => c !== company));

  const handleSignIn = async () => {
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: loginEmail,
        password: loginPassword,
      });
      if (error) throw error;
      setStep(1);
    } catch (e) {
      alert('Login failed: ' + e.message);
    }
  };

  const handleVerifyEmailTrigger = async () => {
    try {
      setIsVerifying(true);
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      setGeneratedCode(code);
      const response = await fetch(
        `${supabaseUrl}/functions/v1/hyper-service`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: supabaseAnonKey,
            Authorization: `Bearer ${supabaseAnonKey}`,
          },
          body: JSON.stringify({ email: formData.email, code: code }),
        }
      );
      if (!response.ok) throw new Error('Function error');
      setStep(-1);
    } catch (e) {
      alert('Verification Error: ' + e.message);
      setIsVerifying(false);
    }
  };

  const handleVerifyOTPManual = () => {
    if (verificationCodeInput === generatedCode) setStep(1);
    else alert('Invalid code.');
  };

  const handleLogOut = () => {
    supabase.auth.signOut();
    setStep(-2);
    setFormData({
      email: '',
      password: '',
      firstName: '',
      lastName: '',
      cellPhone: '',
      currentEmployer: '',
      education: '',
    });
  };

  const calculateMatchStrength = () => {
    if (!salaryTouched.min || !salaryTouched.max) return 0;
    const spread = desiredSalaryMax - desiredSalaryMin;
    if (spread <= 50000) return 100;
    const penalty = ((spread - 50000) / 440000) * 100;
    return Math.max(15, Math.round(100 - penalty));
  };

  const matchStrength = calculateMatchStrength();
  const update = (name, val) => setFormData((p) => ({ ...p, [name]: val }));
  const isValidUrl = (urlString) => {
    if (!urlString || !urlString.trim()) return true;
    try {
      const parsed = new URL(urlString);
      return ['http:', 'https:'].includes(parsed.protocol);
    } catch (_) {
      return false;
    }
  };

  const handlePublishProfile = async () => {
    try {
      setSaveStatus('Saving to Supabase...');
      let resumeUrl = '';
      if (resumeFile) {
        const filePath = `resumes/${Date.now()}_${resumeFile.name}`;
        await supabase.storage.from('resumes').upload(filePath, resumeFile);
        const { data } = supabase.storage
          .from('resumes')
          .getPublicUrl(filePath);
        resumeUrl = data.publicUrl;
      }
      const { error } = await supabase.from('profiles').insert([
        {
          first_name: formData.firstName,
          last_name: formData.lastName,
          email: formData.email,
          cell_phone: formData.cell_phone,
          current_employer: formData.currentEmployer,
          is_unemployed: isUnemployed,
          excluded_companies: excludedCompanies,
          min_salary: desiredSalaryMin,
          max_salary: desiredSalaryMax,
          match_strength: matchStrength,
          most_desired: mostDesired,
          second_desired: secondDesired,
          least_desired: leastDesired,
          commute_miles: maxCommuteMiles,
          hybrid_days: maxHybridDaysIndex,
          education: formData.education,
          resume_url: resumeUrl,
          linkedin_url: linkedinUrl,
          asset_url_1: assetUrl1,
          asset_url_2: assetUrl2,
        },
      ]);
      if (error) throw error;
      setStep(4);
    } catch (e) {
      alert(e.message);
    } finally {
      setSaveStatus('All progress saved securely');
    }
  };

  const isWorkspaceSelected = (mode) =>
    [mostDesired, secondDesired, leastDesired].includes(mode);

  const isFormInvalid =
    (!isUnemployed && !formData.currentEmployer) ||
    !mostDesired ||
    !secondDesired ||
    !leastDesired ||
    !salaryTouched.min ||
    !salaryTouched.max ||
    (isWorkspaceSelected('On-site') && maxCommuteMiles === null) ||
    (isWorkspaceSelected('Hybrid') && maxHybridDaysIndex === null) ||
    !resumeFile ||
    !formData.education ||
    !isValidUrl(linkedinUrl) ||
    !isValidUrl(assetUrl1) ||
    !isValidUrl(assetUrl2);

  const styles = {
    bg:
      theme === 'dark'
        ? 'bg-slate-950 text-slate-100'
        : 'bg-slate-50 text-slate-900',
    header:
      theme === 'dark'
        ? 'border-slate-800 bg-slate-900/50 text-slate-400'
        : 'border-slate-200 bg-white/80 text-slate-800',
    card:
      theme === 'dark'
        ? 'bg-slate-900 border-slate-800 shadow-2xl'
        : 'bg-white border-slate-200 shadow-xl',
    input:
      theme === 'dark'
        ? 'bg-slate-950 border-slate-800 text-white focus:border-emerald-500 placeholder-slate-600'
        : 'bg-white border-slate-400 text-slate-900 focus:border-emerald-600 placeholder-slate-500 font-medium',
    innerCard:
      theme === 'dark'
        ? 'bg-slate-950/40 border-slate-850'
        : 'bg-slate-50 border-slate-300',
    sliderBg:
      theme === 'dark'
        ? 'bg-slate-950/60 border-slate-900'
        : 'bg-slate-100/80 border-slate-300',
    subText: theme === 'dark' ? 'text-slate-400' : 'text-slate-900 font-medium',
    hr: theme === 'dark' ? 'border-slate-800' : 'border-slate-300',
    heading: theme === 'dark' ? 'text-white' : 'text-slate-900 font-extrabold',
    pill:
      theme === 'dark'
        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
        : 'bg-emerald-50 border-emerald-500/40 text-emerald-700 font-bold',
    label:
      theme === 'dark'
        ? 'text-slate-300 font-semibold text-xs uppercase'
        : 'text-slate-900 font-bold text-xs uppercase',
  };

  const renderOnSiteSlider = () => (
    <div
      className={`mt-3 pt-3 border-t ${styles.hr} space-y-2.5 ${styles.sliderBg} p-3 rounded-lg`}
    >
      <div className="flex justify-between items-center">
        <span className={styles.label}>Max Commute</span>
        <span className="text-xs font-mono font-bold px-2 py-0.5 rounded border border-slate-800 text-emerald-400 bg-slate-900">
          {maxCommuteMiles || 0} miles
        </span>
      </div>
      <input
        type="range"
        min="1"
        max="50"
        step="1"
        value={maxCommuteMiles ?? 1}
        onChange={(e) => setMaxCommuteMiles(parseInt(e.target.value))}
        className="w-full accent-emerald-500 h-1.5 rounded-lg appearance-none bg-slate-800 cursor-pointer"
      />
    </div>
  );

  const renderHybridSlider = () => (
    <div
      className={`mt-3 pt-3 border-t ${styles.hr} space-y-2.5 ${styles.sliderBg} p-3 rounded-lg`}
    >
      <div className="flex justify-between items-center">
        <span className={styles.label}>Office Frequency</span>
        <span className="text-xs font-mono font-bold px-2 py-0.5 rounded border border-slate-800 text-emerald-400 bg-slate-900">
          {maxHybridDaysIndex !== null
            ? hybridDayOptions[maxHybridDaysIndex]
            : '---'}
        </span>
      </div>
      <input
        type="range"
        min="0"
        max="3"
        step="1"
        value={maxHybridDaysIndex ?? 0}
        onChange={(e) => setMaxHybridDaysIndex(parseInt(e.target.value))}
        className="w-full accent-emerald-500 h-1.5 rounded-lg appearance-none bg-slate-800 cursor-pointer"
      />
    </div>
  );

  return (
    <div
      className={`min-h-screen ${styles.bg} flex flex-col justify-between font-sans transition-colors duration-150`}
    >
      <header
        className={`border-b ${styles.header} backdrop-blur px-6 py-4 flex justify-between items-start sticky top-0 z-50 h-24 md:h-32`}
      >
        {/* LOGO SECTION - 1.5x larger than last time */}
        <div className="flex items-start h-full">
          <button
            onClick={handleLogoClick}
            className="flex items-center transition-transform hover:scale-105 active:scale-95"
          >
            <img
              src="/logo.png"
              alt="Job Match Logo"
              className="h-40 md:h-[450px] w-auto object-contain drop-shadow-2xl"
            />
          </button>
        </div>

        {/* TOP RIGHT UI - Small & Fixed */}
        <div className="flex flex-col items-end space-y-2 mt-1">
          <div className="flex items-center space-x-2">
            <span className="text-[10px] font-bold uppercase tracking-tight opacity-70">
              Mode:
            </span>
            <div className="flex space-x-1 bg-slate-200 dark:bg-slate-800 p-0.5 rounded-full border dark:border-slate-700">
              <button
                onClick={() => setTheme('light')}
                className={`px-2 py-0.5 text-[9px] font-bold rounded-full ${
                  theme === 'light'
                    ? 'bg-white shadow text-slate-900'
                    : 'text-slate-500'
                }`}
              >
                ☀️ Light
              </button>
              <button
                onClick={() => setTheme('dark')}
                className={`px-2 py-0.5 text-[9px] font-bold rounded-full ${
                  theme === 'dark'
                    ? 'bg-slate-950 shadow text-white'
                    : 'text-slate-400'
                }`}
              >
                🌙 Dark
              </button>
            </div>
          </div>
          {step > -2 && (
            <button
              onClick={handleLogOut}
              className="text-[9px] font-black uppercase text-rose-500 border border-rose-500/20 px-2 py-0.5 rounded hover:bg-rose-500/5 transition-colors"
            >
              Log Out
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 md:p-12 overflow-y-auto">
        <div
          className={`w-full max-w-xl ${styles.card} rounded-2xl p-6 md:p-8 flex flex-col h-auto transition-colors duration-150 shadow-2xl`}
        >
          <div className="flex-1 space-y-6 py-2 block w-full h-auto">
            {step === -2 && (
              <div className="space-y-6">
                <h1
                  className={`text-2xl font-bold ${styles.heading} text-center`}
                >
                  Login to your account
                </h1>
                <div className="space-y-4">
                  <input
                    type="email"
                    placeholder="Email Address"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className={`w-full rounded-lg px-4 py-2.5 text-sm border outline-none ${styles.input}`}
                  />
                  <input
                    type="password"
                    placeholder="Password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className={`w-full rounded-lg px-4 py-2.5 text-sm border outline-none ${styles.input}`}
                  />
                  <button
                    onClick={handleSignIn}
                    className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-2.5 rounded-lg text-sm transition-colors shadow-md"
                  >
                    Sign In
                  </button>
                </div>
                <div className={`border-t ${styles.hr} pt-4 text-center`}>
                  <button
                    onClick={() => setStep(0)}
                    className="text-sm text-emerald-600 font-bold hover:underline"
                  >
                    Create a new account
                  </button>
                </div>
              </div>
            )}

            {step === 0 && (
              <div className="space-y-6">
                <h1
                  className={`text-2xl font-bold ${styles.heading} text-center`}
                >
                  Create Profile
                </h1>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <input
                      type="text"
                      placeholder="First Name *"
                      value={formData.firstName}
                      onChange={(e) => update('firstName', e.target.value)}
                      className={`w-full rounded-lg px-4 py-2.5 text-sm border ${styles.input}`}
                    />
                    <input
                      type="text"
                      placeholder="Last Name *"
                      value={formData.lastName}
                      onChange={(e) => update('lastName', e.target.value)}
                      className={`w-full rounded-lg px-4 py-2.5 text-sm border ${styles.input}`}
                    />
                  </div>
                  <input
                    type="email"
                    placeholder="Personal Email *"
                    value={formData.email}
                    onChange={(e) => update('email', e.target.value)}
                    className={`w-full rounded-lg px-4 py-2.5 text-sm border outline-none ${
                      styles.input
                    } ${
                      !isEmailValid && formData.email
                        ? 'border-rose-500 ring-1 ring-rose-500'
                        : ''
                    }`}
                  />
                  <input
                    type="text"
                    placeholder="Cell Phone *"
                    value={formData.cellPhone}
                    onChange={(e) =>
                      update(
                        'cellPhone',
                        e.target.value.replace(/\D/g, '').slice(0, 10)
                      )
                    }
                    className={`w-full rounded-lg px-4 py-2.5 text-sm border outline-none ${
                      styles.input
                    } ${
                      !isPhoneValid && formData.cellPhone
                        ? 'border-rose-500 ring-1 ring-rose-500'
                        : ''
                    }`}
                  />
                  <div className="space-y-2">
                    <input
                      type="password"
                      placeholder="Create Password *"
                      value={formData.password}
                      onChange={(e) => update('password', e.target.value)}
                      className={`w-full rounded-lg px-4 py-2.5 text-sm border ${styles.input}`}
                    />
                    <div className="grid grid-cols-2 gap-2 p-2 bg-slate-950/20 rounded-lg border border-slate-800 font-bold text-[10px]">
                      <div
                        className={
                          passwordValidations.length
                            ? 'text-emerald-500'
                            : 'text-slate-500'
                        }
                      >
                        ✓ 8+ Chars
                      </div>
                      <div
                        className={
                          passwordValidations.upper
                            ? 'text-emerald-500'
                            : 'text-slate-500'
                        }
                      >
                        ✓ Upper
                      </div>
                      <div
                        className={
                          passwordValidations.lower
                            ? 'text-emerald-500'
                            : 'text-slate-500'
                        }
                      >
                        ✓ Lower
                      </div>
                      <div
                        className={
                          passwordValidations.special
                            ? 'text-emerald-500'
                            : 'text-slate-500'
                        }
                      >
                        ✓ Special
                      </div>
                    </div>
                  </div>
                  {isVerifying && (
                    <p className="text-center text-[10px] font-bold text-emerald-500 animate-pulse italic">
                      Sending code...
                    </p>
                  )}
                  <button
                    onClick={handleVerifyEmailTrigger}
                    disabled={
                      !formData.firstName ||
                      !formData.lastName ||
                      !isEmailValid ||
                      !isPhoneValid ||
                      !isPasswordValid
                    }
                    className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-2.5 rounded-lg text-sm transition-colors shadow-md disabled:opacity-20"
                  >
                    Verify Email
                  </button>
                  <button
                    onClick={() => setStep(-2)}
                    className="w-full text-center text-xs text-slate-500 font-bold hover:underline"
                  >
                    Back to login
                  </button>
                </div>
              </div>
            )}

            {step === -1 && (
              <div className="space-y-6 text-center">
                <h1 className={`text-2xl font-bold ${styles.heading}`}>
                  Identity Verification
                </h1>
                <p className="text-xs text-slate-500 font-bold">
                  Enter the 6-digit code sent to {formData.email}
                </p>
                <input
                  type="text"
                  placeholder="000000"
                  value={verificationCodeInput}
                  onChange={(e) => setVerificationCodeInput(e.target.value)}
                  className={`w-full rounded-lg px-4 py-3 text-center text-2xl font-mono tracking-[0.5em] outline-none border ${styles.input}`}
                />
                <button
                  onClick={handleVerifyOTPManual}
                  className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-black py-4 rounded-xl shadow-lg transition-all uppercase tracking-widest"
                >
                  Confirm Code
                </button>
                <button
                  onClick={() => setStep(0)}
                  className="text-[10px] text-slate-500 hover:underline mt-4 block"
                >
                  Change email address
                </button>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-10 animate-in fade-in duration-500">
                <div className="space-y-5">
                  <h1
                    className={`text-2xl font-extrabold ${styles.heading} text-center`}
                  >
                    Current Employer
                  </h1>
                  <div
                    className={`${styles.innerCard} border rounded-xl p-4 text-xs ${styles.subText} text-center shadow-sm`}
                  >
                    If you have a current employer please select from the below
                    field. You WILL NOT be visible to your current employer, the
                    parent company or any sister companies affiliated with your
                    current employer.
                  </div>
                  <div className="space-y-3.5 pt-1 relative">
                    <label className={styles.label}>Company Search</label>
                    <input
                      type="text"
                      placeholder={
                        isUnemployed
                          ? 'Unemployed state active...'
                          : 'Search...'
                      }
                      value={searchQuery}
                      disabled={isUnemployed}
                      onFocus={() => setIsSearching(true)}
                      onChange={(e) => handleSearchChange(e.target.value)}
                      className={`w-full rounded-lg px-4 py-2.5 text-sm outline-none border font-bold ${styles.input}`}
                    />
                    {isSearching && searchQuery.length > 1 && !isUnemployed && (
                      <div
                        className={`absolute z-20 w-full mt-1 border rounded-lg max-h-40 overflow-y-auto divide-y shadow-2xl ${
                          theme === 'dark'
                            ? 'bg-slate-950 border-slate-800'
                            : 'bg-white border-slate-300'
                        }`}
                      >
                        {apiResults.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => {
                              update('currentEmployer', c);
                              setSearchQuery(c);
                              setIsSearching(false);
                            }}
                            className="w-full text-left px-4 py-3 text-sm hover:bg-emerald-500/10"
                          >
                            {c}
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="flex items-center space-x-2.5 pl-1">
                      <input
                        type="checkbox"
                        id="un"
                        checked={isUnemployed}
                        onChange={(e) => {
                          setIsUnemployed(e.target.checked);
                          if (e.target.checked) {
                            update('currentEmployer', 'Unemployed');
                            setSearchQuery('');
                          }
                        }}
                        className="w-4 h-4 rounded accent-emerald-500"
                      />
                      <label htmlFor="un" className="text-xs font-bold">
                        Unemployed
                      </label>
                    </div>
                  </div>
                  <div className="space-y-3 pt-1 relative">
                    <h3
                      className={`text-sm font-bold uppercase text-center ${styles.heading}`}
                    >
                      Employer Exclusions
                    </h3>
                    <p className="text-[10px] text-center text-slate-500 font-bold leading-tight px-4">
                      Please select all employers you CAN NOT or DO NOT want to
                      work for. These employers will be excluded from your match
                      visibility. These WILL NOT include any parent or sister
                      connected companies and must be added individually.
                    </p>
                    <input
                      type="text"
                      placeholder="Type company to exclude..."
                      value={exclusionQuery}
                      onFocus={() => setIsSearchingExclusions(true)}
                      onChange={(e) => handleExclusionChange(e.target.value)}
                      className={`w-full rounded-lg px-4 py-2.5 text-sm border outline-none ${styles.input}`}
                    />
                    {isSearchingExclusions && exclusionQuery.length > 1 && (
                      <div
                        className={`absolute z-30 w-full mt-1 border rounded-lg max-h-40 overflow-y-auto divide-y bg-slate-950 border-slate-800 shadow-2xl`}
                      >
                        {exclusionApiResults.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => addExclusion(c)}
                            className={`w-full text-left px-4 py-2.5 text-sm hover:bg-emerald-500/10 transition-colors`}
                          >
                            {c}
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2 pt-2">
                      {excludedCompanies.map((c) => (
                        <span
                          key={c}
                          className={`inline-flex items-center px-3 py-1.5 rounded-full border text-xs ${styles.pill}`}
                        >
                          {c}
                          <button
                            onClick={() => removeExclusion(c)}
                            className="ml-2 hover:text-rose-500"
                          >
                            ✕
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <hr className={styles.hr} />

                <div className="space-y-6">
                  <div className="space-y-1.5 text-center">
                    <h1 className={`text-xl font-bold ${styles.heading}`}>
                      Target Yearly Compensation
                    </h1>
                    <p className={`text-[11px] px-4 ${styles.subText} italic`}>
                      Please be as accurate with the minimum and maximum yearly
                      salary desired. This will directly impact the match rate
                      to a potential employer.
                    </p>
                  </div>
                  <div
                    className={`space-y-5 border rounded-xl p-4 ${styles.innerCard} shadow-sm`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className={styles.label}>
                        Match Accuracy Probability:
                      </span>
                      <span
                        className={`text-xs font-mono font-bold px-2 py-0.5 rounded ${
                          matchStrength > 80
                            ? 'bg-emerald-500/20 text-emerald-500'
                            : 'bg-rose-500/20 text-rose-500'
                        }`}
                      >
                        {salaryTouched.min && salaryTouched.max
                          ? `${matchStrength}%`
                          : '---'}
                      </span>
                    </div>
                    <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden mb-4">
                      <div
                        className="h-full bg-emerald-500 transition-all duration-700"
                        style={{ width: `${matchStrength}%` }}
                      />
                    </div>
                    <div className="space-y-4">
                      <div>
                        <div className="flex justify-between text-xs font-bold uppercase mb-2">
                          <span>Min Salary</span>
                          <span className="text-emerald-500 font-mono">
                            ${desiredSalaryMin.toLocaleString()}
                          </span>
                        </div>
                        <input
                          type="range"
                          min="10000"
                          max="500000"
                          step="5000"
                          value={desiredSalaryMin}
                          onChange={(e) => {
                            setDesiredSalaryMin(parseInt(e.target.value));
                            setSalaryTouched((p) => ({ ...p, min: true }));
                          }}
                          className="w-full accent-emerald-500 h-1.5 rounded-lg appearance-none bg-slate-800 cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-xs font-bold uppercase mb-2">
                          <span>Max Salary</span>
                          <span className="text-emerald-500 font-mono">
                            ${desiredSalaryMax.toLocaleString()}
                          </span>
                        </div>
                        <input
                          type="range"
                          min="10000"
                          max="500000"
                          step="5000"
                          value={desiredSalaryMax}
                          onChange={(e) => {
                            setDesiredSalaryMax(parseInt(e.target.value));
                            setSalaryTouched((p) => ({ ...p, max: true }));
                          }}
                          className="w-full accent-emerald-500 h-1.5 rounded-lg appearance-none bg-slate-800 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <hr className={styles.hr} />

                <div className="space-y-6">
                  <h1
                    className={`text-xl font-bold ${styles.heading} text-center`}
                  >
                    Job Preferences Matrix
                  </h1>
                  <div className="grid grid-cols-1 gap-4">
                    <div
                      className={`border p-4 rounded-xl ${styles.innerCard}`}
                    >
                      <div className="flex items-center justify-between">
                        <label className={styles.label}>#1 Most Desired</label>
                        <select
                          value={mostDesired}
                          onChange={(e) => setMostDesired(e.target.value)}
                          className={`border rounded-lg px-2 py-1.5 text-xs w-48 ${styles.input}`}
                        >
                          <option value="">Select...</option>
                          {JOB_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>
                      {mostDesired === 'On-site' && renderOnSiteSlider()}{' '}
                      {mostDesired === 'Hybrid' && renderHybridSlider()}
                    </div>
                    <div
                      className={`border p-4 rounded-xl ${styles.innerCard}`}
                    >
                      <div className="flex items-center justify-between">
                        <label className={styles.label}>#2 Secondary</label>
                        <select
                          value={secondDesired}
                          disabled={!mostDesired}
                          onChange={(e) => setSecondDesired(e.target.value)}
                          className={`border rounded-lg px-2 py-1.5 text-xs w-48 ${styles.input}`}
                        >
                          <option value="">Select...</option>
                          {JOB_TYPES.filter((t) => t !== mostDesired).map(
                            (t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            )
                          )}
                        </select>
                      </div>
                      {secondDesired === 'On-site' && renderOnSiteSlider()}{' '}
                      {secondDesired === 'Hybrid' && renderHybridSlider()}
                    </div>
                    <div
                      className={`border p-4 rounded-xl ${styles.innerCard}`}
                    >
                      <div className="flex items-center justify-between">
                        <label className={styles.label}>#3 Least Desired</label>
                        <select
                          value={leastDesired}
                          disabled={!secondDesired}
                          onChange={(e) => setLeastDesired(e.target.value)}
                          className={`border rounded-lg px-2 py-1.5 text-xs w-48 ${styles.input}`}
                        >
                          <option value="">Select...</option>
                          {JOB_TYPES.filter(
                            (t) => t !== mostDesired && t !== secondDesired
                          ).map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>
                      {leastDesired === 'On-site' && renderOnSiteSlider()}{' '}
                      {leastDesired === 'Hybrid' && renderHybridSlider()}
                    </div>
                  </div>
                </div>

                <hr className={styles.hr} />

                <div className="space-y-6">
                  <h1
                    className={`text-xl font-bold ${styles.heading} text-center`}
                  >
                    Education & Assets
                  </h1>
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <label className={styles.label}>
                        Highest Level of Education (Required)
                      </label>
                      <select
                        value={formData.education}
                        onChange={(e) => update('education', e.target.value)}
                        className={`w-full border rounded-lg px-3 py-2 text-sm font-bold ${styles.input}`}
                      >
                        <option value="" disabled>
                          Pick One...
                        </option>
                        {[
                          'High School',
                          "Associate's Degree",
                          "Bachelor's Degree",
                          "Master's Degree",
                          'PhD',
                        ].map((l) => (
                          <option key={l} value={l}>
                            {l}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className={styles.label}>
                        Upload Resume (Required)
                      </label>
                      <input
                        type="file"
                        accept=".pdf,.docx"
                        onChange={(e) =>
                          setResumeFile(e.target.files[0] || null)
                        }
                        className={`w-full rounded-lg px-3 py-2 text-xs border ${styles.input} cursor-pointer`}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className={styles.label}>
                        LinkedIn Profile URL (Optional)
                      </label>
                      <input
                        type="url"
                        placeholder="https://..."
                        value={linkedinUrl}
                        onChange={(e) => setLinkedinUrl(e.target.value)}
                        className={`w-full rounded-lg px-4 py-2 text-sm border outline-none ${
                          !isValidUrl(linkedinUrl)
                            ? 'border-rose-500'
                            : styles.input
                        }`}
                      />
                    </div>
                    <div className="space-y-4 text-center">
                      <h3 className={`text-sm font-bold ${styles.heading}`}>
                        Additional Assets
                      </h3>
                      <div className="space-y-3">
                        <input
                          type="url"
                          placeholder="Vimeo URL"
                          value={assetUrl1}
                          onChange={(e) => setAssetUrl1(e.target.value)}
                          className={`w-full rounded-lg px-4 py-2.5 text-sm border outline-none ${
                            !isValidUrl(assetUrl1)
                              ? 'border-rose-500'
                              : styles.input
                          }`}
                        />
                        <input
                          type="url"
                          placeholder="Behance URL"
                          value={assetUrl2}
                          onChange={(e) => setAssetUrl2(e.target.value)}
                          className={`w-full rounded-lg px-4 py-2.5 text-sm border outline-none ${
                            !isValidUrl(assetUrl2)
                              ? 'border-rose-500'
                              : styles.input
                          }`}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className={`pt-8 border-t ${styles.hr} flex space-x-4`}>
                  <button
                    onClick={() => setStep(-1)}
                    className="w-1/3 py-3.5 rounded-xl text-sm font-black bg-slate-200 text-black border border-slate-300 shadow-sm transition-opacity hover:opacity-90"
                  >
                    Back
                  </button>
                  <button
                    onClick={handlePublishProfile}
                    disabled={isFormInvalid}
                    className="flex-1 font-semibold py-3.5 rounded-xl text-sm bg-emerald-600 text-white disabled:opacity-20 transition-all shadow-md uppercase tracking-widest"
                  >
                    Publish Profile
                  </button>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="text-center py-10 space-y-4">
                <div className="text-5xl">✅</div>
                <h1 className={`text-2xl font-bold ${styles.heading}`}>
                  Profile Published
                </h1>
                <button
                  onClick={() => setStep(1)}
                  className="text-emerald-500 font-bold hover:underline uppercase text-[10px] tracking-widest"
                >
                  New Candidate Registration
                </button>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
