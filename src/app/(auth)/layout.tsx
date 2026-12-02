import Link from 'next/link'
import { sk } from '@/copy/sk'

export default function AuthLayout({ children }: LayoutProps<'/'>) {
  return (
    <div className="auth-wrap">
      <div className="auth-bar">
        <Link className="mx-wordmark" href="/">
          {sk.brand.name}
        </Link>
      </div>
      {children}
    </div>
  )
}
