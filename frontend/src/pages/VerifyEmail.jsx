import { useState, useEffect, useRef } from "react"
import { useNavigate, useSearchParams, Link } from "react-router-dom"
import { Loader2, CheckCircle2, AlertTriangle, XCircle, Mail, ArrowRight } from "lucide-react"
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

export default function VerifyEmail() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const login = useAuthStore((s) => s.login)
  const token = searchParams.get("token") || ""

  const [status, setStatus] = useState("loading") // loading | success | already_used | expired | invalid
  const [message, setMessage] = useState("Verifying your email address...")
  const [targetRoute, setTargetRoute] = useState("/login")
  const [hasSession, setHasSession] = useState(false)

  const [email, setEmail] = useState("")
  const [resending, setResending] = useState(false)
  const [cooldown, setCooldown] = useState(0)

  const hasRequested = useRef(false)
  const redirectTimer = useRef(null)

  useEffect(() => {
    if (cooldown <= 0) return
    const t = setInterval(() => setCooldown((c) => (c <= 1 ? 0 : c - 1)), 1000)
    return () => clearInterval(t)
  }, [cooldown])

  useEffect(() => {
    return () => {
      if (redirectTimer.current) clearTimeout(redirectTimer.current)
    }
  }, [])

  useEffect(() => {
    if (hasRequested.current) return
    hasRequested.current = true

    if (!token.trim()) {
      setStatus("invalid")
      setMessage("Verification link is invalid or missing a token.")
      return
    }

    api.post(API_ROUTES.VERIFY_EMAIL, { token })
      .then(({ data }) => {
        setStatus("success")
        setMessage(data.message || "Email verified successfully!")
        if (data.user && data.token) {
          login(data.user, data.token)
          try {
            const ch = new BroadcastChannel("ethicalai-auth-sync")
            ch.postMessage({ type: "EMAIL_VERIFIED", user: data.user, token: data.token })
            ch.close()
          } catch {
            // BroadcastChannel unavailable; original tab will auto-login via status polling.
          }
          const dest = homeRouteFor(data.user.role)
          setTargetRoute(dest)
          setHasSession(true)
          navigate(dest, { replace: true })
        } else {
          setTargetRoute("/login")
        }
      })
      .catch((err) => {
        const code = err.response?.data?.code
        const detail = err.response?.data?.detail || "Could not verify your email. Please request a new link."
        if (err.response?.data?.email) setEmail(err.response.data.email)
        if (code === "ALREADY_USED") setStatus("already_used")
        else if (code === "EXPIRED_LINK") setStatus("expired")
        else setStatus("invalid")
        setMessage(detail)
      })
  }, [token, login, navigate])

  async function handleResend(e) {
    e.preventDefault()
    const trimmed = email.trim().toLowerCase()
    if (!trimmed || !trimmed.includes("@")) {
      toast.error("Please enter a valid email address")
      return
    }
    setResending(true)
    try {
      const { data } = await api.post(API_ROUTES.RESEND_VERIFICATION, { email: trimmed })
      if (data.already_verified) {
        toast.success(data.message || "This email is already verified. You can sign in now.")
        navigate("/login")
        return
      }
      toast.success(data.message || "Verification email sent! Check your inbox.")
      setCooldown(60)
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to send verification email. Please try again.")
    } finally {
      setResending(false)
    }
  }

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
          {status === "loading" && (
            <>
              <div className="w-16 h-16 rounded-2xl bg-foam border border-sage/20 flex items-center justify-center mx-auto mb-5">
                <Loader2 size={28} className="text-forest animate-spin" />
              </div>
              <h2 className="text-ink text-xl mb-2" style={{ fontFamily: "Georgia, serif" }}>
                Verifying your email
              </h2>
              <p className="text-stone text-sm">{message}</p>
            </>
          )}

          {status === "success" && (
            <>
              <div className="w-16 h-16 rounded-2xl bg-foam border border-sage/20 flex items-center justify-center mx-auto mb-5">
                <CheckCircle2 size={30} className="text-forest" />
              </div>
              <h2 className="text-ink text-xl mb-2" style={{ fontFamily: "Georgia, serif" }}>
                Email verified!
              </h2>
              <p className="text-stone text-sm leading-relaxed mb-6">
                {message} {hasSession ? "Redirecting you to your dashboard..." : "You can now sign in."}
              </p>
              <button
                onClick={() => navigate(targetRoute, { replace: true })}
                className="btn-primary w-full flex items-center justify-center gap-2 py-3"
              >
                {hasSession ? "Continue to dashboard" : "Go to Login"}
                <ArrowRight size={15} />
              </button>
            </>
          )}

          {status === "already_used" && (
            <>
              <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-copper/20 flex items-center justify-center mx-auto mb-5">
                <AlertTriangle size={28} className="text-copper" />
              </div>
              <h2 className="text-ink text-xl mb-2" style={{ fontFamily: "Georgia, serif" }}>
                Link already used
              </h2>
              <p className="text-stone text-sm leading-relaxed mb-6">{message}</p>
              <button
                onClick={() => navigate("/login")}
                className="btn-primary w-full flex items-center justify-center gap-2 py-3"
              >
                Go to Login
                <ArrowRight size={15} />
              </button>
            </>
          )}

          {(status === "expired" || status === "invalid") && (
            <>
              <div className="w-16 h-16 rounded-2xl bg-orange-50 border border-terra/20 flex items-center justify-center mx-auto mb-5">
                <XCircle size={28} className="text-terra" />
              </div>
              <h2 className="text-ink text-xl mb-2" style={{ fontFamily: "Georgia, serif" }}>
                {status === "expired" ? "Link expired" : "Invalid link"}
              </h2>
              <p className="text-stone text-sm leading-relaxed mb-6">{message}</p>

              <form onSubmit={handleResend} className="flex flex-col gap-3 text-left">
                <label className="block text-xs font-medium text-ink uppercase tracking-wide">
                  Send a new verification link
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@university.edu"
                  className="input-field"
                  required
                />
                <button
                  type="submit"
                  disabled={resending || cooldown > 0}
                  className="btn-primary w-full flex items-center justify-center gap-2 py-2.5 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {resending ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      Sending...
                    </>
                  ) : cooldown > 0 ? (
                    `Resend email (${cooldown}s)`
                  ) : (
                    <>
                      <Mail size={15} />
                      Resend verification email
                    </>
                  )}
                </button>
              </form>

              <p className="text-center text-xs text-stone mt-5">
                <Link to="/login" className="text-sage hover:text-forest font-medium">
                  Back to Sign in
                </Link>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

