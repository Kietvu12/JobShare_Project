import React, { useEffect, useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Building2, Check, AlertCircle, Loader2 } from 'lucide-react'
import apiService from '../../services/api'
import { uiText } from '../../utils/uiText.js';

const BusinessVerifyEmail = () => {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const token = (searchParams.get('token') || '').trim()
  const [state, setState] = useState('loading')
  const [message, setMessage] = useState('Đang xác thực email...')

  useEffect(() => {
    let mounted = true
    const run = async () => {
      if (!token) {
        if (mounted) {
          setState('error')
          setMessage(uiText('Không tìm thấy token xác thực.', 'Verification token not found.', '認証トークンが見つかりません。'))
        }
        return
      }
      try {
        const res = await apiService.verifyBusinessEmail(token)
        if (!mounted) return
        setState('success')
        setMessage(
          res?.data?.result === 'already_verified'
            ? uiText('Email đã được xác thực trước đó. Bạn có thể đăng nhập ngay.', 'Email was already verified. You can sign in now.', 'メールは既に認証されています。今すぐログインできます。')
            : (res.message || uiText('Xác thực email thành công. Bạn có thể đăng nhập ngay.', 'Email verified successfully. You can sign in now.', 'メール認証が完了しました。ログインできます。'))
        )
      } catch (err) {
        if (!mounted) return
        setState('error')
        setMessage(err.message || uiText('Không thể xác thực email.', 'Could not verify the email.', 'メールを認証できません。'))
      }
    }
    run()
    return () => { mounted = false }
  }, [token])

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-gradient-to-br from-slate-100 via-violet-50 to-blue-50 px-4 py-8">
      <Helmet>
        <title>{uiText('Xác thực email | JobShare Business', 'Verify email | JobShare Business', 'メール認証 | JobShare Business')}</title>
      </Helmet>
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xl">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-violet-100 text-violet-700">
          {state === 'loading' && <Loader2 className="h-6 w-6 animate-spin" />}
          {state === 'success' && <Check className="h-6 w-6" />}
          {state === 'error' && <AlertCircle className="h-6 w-6 text-red-600" />}
        </div>
        <div className="mb-2 inline-flex items-center gap-1 text-[10px] font-semibold text-violet-700">
          <Building2 className="h-3.5 w-3.5" />
          JobShare Business
        </div>
        <h1 className="text-base font-bold text-slate-900">
          {state === 'loading' ? uiText('Đang xác thực...', 'Verifying...', '認証中...') : state === 'success' ? uiText('Xác thực thành công', 'Verification successful', '認証に成功しました') : uiText('Xác thực thất bại', 'Verification failed', '認証に失敗しました')}
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-slate-500">{message}</p>
        {state !== 'loading' && (
          <div className="mt-6 space-y-2">
            <button
              type="button"
              onClick={() => navigate('/business/login')}
              className="w-full rounded-lg bg-violet-600 py-2.5 text-xs font-semibold text-white hover:bg-violet-700"
            >
              {uiText('Đến trang đăng nhập', 'Go to sign in', 'ログインページへ')}
            </button>
            {state === 'error' && (
              <Link to="/business/register" className="block text-[10px] font-semibold text-violet-700 hover:text-violet-800">
                {uiText('Đăng ký lại', 'Register again', '再登録')}
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default BusinessVerifyEmail
