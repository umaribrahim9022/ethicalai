import { useState, useEffect, useRef } from "react"
import { useNavigate, Link } from "react-router-dom"
import { Eye, EyeOff, Loader2, Mail, ArrowRight, RefreshCw, AlertTriangle } from "lucide-react"
import toast from "react-hot-toast"
import useAuthStore from "../store/authStore"
import { ROLES, API_ROUTES } from "../utils/constants"
import api from "../utils/api"
import LogoAnimated from "../components/shared/LogoAnimated"

function homeRouteFor(role) {
  if (role === ROLES.STUDENT) return "/chat"
  if (role === ROLES.EDUCATOR) return "/dashboard"
  return "/users"
}

export default function Register() {
  const navigate = useNavigate()
  const login = useAuthStore((s) => s.login)

  const [form, setForm] = useState({
    name:     "",
    email:    "",
    password: "",
    confirm:  "",
    role:     ROLES.STUDENT,
    educatorCode: "",
  })
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading]           = useState(false)
  const [submitted, setSubmitted]       = useState(false)
  const [emailSent, setEmailSent]       = useState(true)
  const [emailError, setEmailError]     = useState("")
  const [resending, setResending]       = useState(false)
  const [cooldown, setCooldown]         = useState(0)
  const [pollToken, setPollToken]       = useState("")
  const signedInRef                     = useRef(false)

  useEffect(() => {
    if (cooldown <= 0) return
    const t = setInterval(() => setCooldown((c) => (c <= 1 ? 0 : c - 1)), 1000)
    return () => clearInterval(t)
  }, [cooldown])

  useEffect(() => {
    if (!submitted || !pollToken) return
    signedInRef.current = false
    const targetEmail = form.email.trim().toLowerCase()

    function completeAutoLogin(user, token) {
      if (signedInRef.current || !user || !token) return
      signedInRef.current = true
      login(user, token)
      toast.success("Email verified! Signing you in...")
      navigate(homeRouteFor(user.role), { replace: true })
    }

    let channel = null
    try {
      channel = new BroadcastChannel("ethicalai-auth-sync")
      channel.onmessage = (event) => {
        const msg = event?.data
        if (
          msg?.type === "EMAIL_VERIFIED" &&
          msg?.user?.email?.toLowerCase() === targetEmail &&
          msg?.token
        ) {
          completeAutoLogin(msg.user, msg.token)
        }
      }
    } catch {
      // BroadcastChannel unavailable; polling below still handles auto sign-in.
    }

    let inFlight = false
    const interval = setInterval(async () => {
      if (signedInRef.current || inFlight) return
      inFlight = true
      try {
        const { data } = await api.post(API_ROUTES.VERIFICATION_STATUS, { poll_token: pollToken })
        if (data?.verified && data?.user && data?.token) {
          completeAutoLogin(data.user, data.token)
        }
      } catch {
        // Ignore transient polling errors and try again on the next tick.
      } finally {
        inFlight = false
      }
    }, 2500)

    return () => {
      clearInterval(interval)
      if (channel) channel.close()
    }
  }, [submitted, pollToken, form.email, login, navigate])

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.name || !form.email || !form.password || !form.confirm) {
      toast.error("Please fill in all fields")
      return
    }
    if (form.password !== form.confirm) {
      toast.error("Passwords do not match")
      return
    }
    if (form.password.length < 8) {
      toast.error("Password must be at least 8 characters")
      return
    }
    setLoading(true)
    try {
      const { data } = await api.post(API_ROUTES.REGISTER, {
        name: form.name,
        email: form.email,
        password: form.password,
        role: form.role,
        educator_code: form.educatorCode || null,
      })
      const sent = data?.email_sent !== false
      setEmailSent(sent)
      setEmailError(sent ? "" : (data?.detail || "We couldn't send the verification email. Please try clicking Resend email."))
      setPollToken(data?.poll_token || "")
      setCooldown(sent ? 60 : 0)
      setSubmitted(true)
      if (!sent) toast.error("Account created, but email failed to send")
    } catch (err) {
      toast.error(err.response?.data?.detail || "Registration failed. Try again.")
    } finally {
      setLoading(false)
    }
  }

  async function handleResend() {
    if (resending || cooldown > 0) return
    setResending(true)
    try {
      const { data } = await api.post(API_ROUTES.RESEND_VERIFICATION, { email: form.email })
      if (data.already_verified) {
        toast.success(data.message || "This email is already verified. You can sign in now.")
        navigate("/login")
        return
      }
      setEmailSent(true)
      setEmailError("")
      setCooldown(60)
      toast.success(data.message || "Verification email sent!")
    } catch (err) {
      const msg = err.response?.data?.detail || "Failed to send verification email. Please try again."
      setEmailError(msg)
      toast.error(msg)
    } finally {
      setResending(false)
    }
  }

  // ── Check your email screen ──────────────────────────────────────────
  if (submitted) {
    return (
      <div className="min-h-screen bg-parchment flex items-center justify-center p-6">
        <div className="w-full max-w-md">

          <div className="flex flex-col items-center mb-10">
            <LogoAnimated size={64} />
            <h1 className="text-forest text-2xl mt-4" style={{ fontFamily: "Georgia, serif" }}>
              Ethical AI
            </h1>
          </div>

          <div className="bg-white rounded-2xl border border-stone/30 shadow-sm p-8 text-center">

            <div className={`w-16 h-16 rounded-2xl border flex items-center justify-center mx-auto mb-5
              ${emailSent ? "bg-foam border-sage/20" : "bg-orange-50 border-terra/20"}`}>
              {emailSent ? <Mail size={28} className="text-forest" /> : <AlertTriangle size={28} className="text-terra" />}
            </div>

            <h2 className="text-ink text-xl mb-2" style={{ fontFamily: "Georgia, serif" }}>
              {emailSent ? "Check your email" : "Verification email not sent"}
            </h2>

            <p className="text-stone text-sm leading-relaxed mb-1">
              {emailSent ? "We sent a verification link to" : "Your account was created for"}
            </p>
            <p className="text-forest text-sm font-semibold mb-5 break-all">
              {form.email}
            </p>

            {emailError && (
              <div className="bg-orange-50 border border-terra/30 rounded-xl px-4 py-3 text-left mb-4">
                <p className="text-xs text-terra leading-relaxed">{emailError}</p>
              </div>
            )}

            <div className="bg-parchment border border-stone/30 rounded-xl px-5 py-4 text-left mb-4">
              <p className="text-xs text-stone leading-relaxed">
                Open the verification link in your email to activate your account. The link expires in 24 hours and can only be used once. If you don&rsquo;t see it, check your spam or junk folder.
              </p>
            </div>

            {pollToken && (
              <div className="flex items-center justify-center gap-2 text-xs text-forest bg-foam border border-sage/20 rounded-xl px-4 py-2.5 mb-5">
                <span className="w-2 h-2 rounded-full bg-sage animate-pulse flex-shrink-0" />
                <span>Waiting for verification&hellip; You&rsquo;ll be signed in automatically as soon as you click the link.</span>
              </div>
            )}

            <div className="flex flex-col gap-3">
              <button
                onClick={handleResend}
                disabled={resending || cooldown > 0}
                className="btn-primary w-full flex items-center justify-center gap-2 py-3 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {resending ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    Sending email...
                  </>
                ) : cooldown > 0 ? (
                  <>
                    <RefreshCw size={15} />
                    Resend email ({cooldown}s)
                  </>
                ) : (
                  <>
                    <RefreshCw size={15} />
                    Resend email
                  </>
                )}
              </button>

              <button
                onClick={() => navigate("/login")}
                className="btn-secondary w-full flex items-center justify-center gap-2 py-2.5"
              >
                Go to Login
                <ArrowRight size={15} />
              </button>
            </div>

            <p className="text-xs text-stone mt-5">
              Wrong email or role?{" "}
              <button
                onClick={() => { setSubmitted(false); setEmailError(""); setCooldown(0); setPollToken("") }}
                className="text-sage hover:text-forest font-medium"
              >
                Register again
              </button>
            </p>

          </div>
        </div>
      </div>
    )
  }

  // ── Registration form ────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-parchment flex items-center justify-center p-6">
      <div className="w-full max-w-md">

        <div className="flex flex-col items-center mb-10">
          <LogoAnimated size={64} />
          <h1 className="text-forest text-2xl mt-4" style={{ fontFamily: "Georgia, serif" }}>
            Ethical AI
          </h1>
          <p className="text-stone text-sm mt-1">Create your account</p>
        </div>

        <div className="bg-white rounded-2xl border border-stone/30 shadow-sm p-8">

          <div className="mb-6">
            <h2 className="text-ink mb-1" style={{ fontFamily: "Georgia, serif" }}>Get started</h2>
            <p className="text-stone text-sm">Fill in your details to create an account</p>
          </div>

          <div className="flex rounded-xl border border-stone/40 overflow-hidden mb-6 bg-parchment">
            {[ROLES.STUDENT, ROLES.EDUCATOR].map((role) => (
              <button
                key={role}
                onClick={() => setForm({ ...form, role })}
                className={`flex-1 py-2.5 text-sm font-medium capitalize transition-colors duration-200
                  ${form.role === role ? "bg-forest text-foam" : "text-stone hover:text-ink"}`}
              >
                {role}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-5">

            {form.role === ROLES.EDUCATOR && (
              <div>
                <label className="block text-xs font-medium text-ink mb-1.5 uppercase tracking-wide">
                  Educator access code
                </label>
                <input
                  type="text"
                  name="educatorCode"
                  value={form.educatorCode}
                  onChange={handleChange}
                  placeholder="Ask your administrator for this code"
                  className="input-field"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-ink mb-1.5 uppercase tracking-wide">
                Full name
              </label>
              <input
                type="text"
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Your full name"
                className="input-field"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-ink mb-1.5 uppercase tracking-wide">
                Email address
              </label>
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                placeholder="you@university.edu"
                className="input-field"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-ink mb-1.5 uppercase tracking-wide">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder="Minimum 8 characters"
                  className="input-field pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone hover:text-ink transition-colors"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-ink mb-1.5 uppercase tracking-wide">
                Confirm password
              </label>
              <input
                type="password"
                name="confirm"
                value={form.confirm}
                onChange={handleChange}
                placeholder="Re-enter your password"
                className="input-field"
              />
              {form.confirm && form.password !== form.confirm && (
                <p className="text-terra text-xs mt-1.5">Passwords do not match</p>
              )}
              {form.confirm && form.password === form.confirm && form.confirm.length > 0 && (
                <p className="text-sage text-xs mt-1.5">Passwords match</p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full flex items-center justify-center gap-2 py-3 mt-1"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Creating account...
                </>
              ) : (
                "Create account"
              )}
            </button>

          </form>

          <p className="text-center text-sm text-stone mt-6">
            Already have an account?{" "}
            <Link to="/login" className="text-sage hover:text-forest font-medium">
              Sign in
            </Link>
          </p>

        </div>
      </div>
    </div>
  )
}