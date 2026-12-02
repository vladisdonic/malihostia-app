import type { Metadata } from 'next'
import Link from 'next/link'
import { sk } from '@/copy/sk'
import { listRegionsForAdmin } from '@/lib/admin/queries'
import { HotelForm } from '@/components/admin/HotelForm'

export const metadata: Metadata = { title: sk.admin.newHotel.title }

export default async function NewHotelPage() {
  const regions = await listRegionsForAdmin()
  return (
    <div className="adm-page">
      <Link className="mx-link w-fit" href="/admin/hotely">
        {sk.admin.detail.back}
      </Link>
      <h1 className="mx-h1">{sk.admin.newHotel.title}</h1>
      <p className="mx-body">{sk.admin.newHotel.lead}</p>
      <HotelForm regions={regions} />
    </div>
  )
}
