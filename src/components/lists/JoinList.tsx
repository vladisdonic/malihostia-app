'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { sk } from '@/copy/sk'
import { joinSharedList } from '@/app/(public)/ucet/zoznamy/actions'
import { Button, ButtonLink } from '@/components/ui/Button'
import { useViewer } from '@/components/viewer/ViewerProvider'

export function JoinList({ token }: { token: string }) {
  const { status, viewer } = useViewer()
  const router = useRouter()
  const [pending, start] = useTransition()
  const [error, setError] = useState(false)
  if (status === 'loading') return null
  if (!viewer.signedIn) {
    return (
      <div className="flex flex-col gap-2">
        <ButtonLink variant="primary" href={`/prihlasenie?dalej=${encodeURIComponent(`/z/${token}`)}`} className="w-fit">
          {sk.lists.signInToJoin}
        </ButtonLink>
        <p className="mx-small">{sk.lists.joinHint}</p>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-2">
      <Button
        variant="primary"
        className="w-fit"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await joinSharedList({ token })
            if (res.ok) router.push(`/ucet/zoznamy/${res.listId}`)
            else setError(true)
          })
        }
      >
        {sk.lists.join}
      </Button>
      {error ? (
        <p className="auth-err" role="alert">
          {sk.lists.failed}
        </p>
      ) : null}
    </div>
  )
}
