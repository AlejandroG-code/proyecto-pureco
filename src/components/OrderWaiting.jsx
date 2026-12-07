import React, { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { fetchQueueStatus, cancelQueuedOrder } from '../plcConnection'

const STORAGE_KEY = 'clickgo_waiting_order'

export default function OrderWaiting() {
  const location = useLocation()
  const navigate = useNavigate()

  const initialData = (() => {
    if (location.state?.id_pedido) {
      return {
        id_pedido: location.state.id_pedido,
        piece: location.state.piece || null,
        position: Number(location.state.position || 1),
        message: location.state.message || 'Hay un pedido, te pondremos en espera'
      }
    }
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY)
      if (saved) return JSON.parse(saved)
    } catch {
      // Ignorar errores de sessionStorage
    }
    return null
  })()

  const [orderInfo] = useState(initialData)
  const [position, setPosition] = useState(initialData?.position || 1)
  const [canceling, setCanceling] = useState(false)

  useEffect(() => {
    if (!orderInfo?.id_pedido) {
      navigate('/', { replace: true })
      return
    }

    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(orderInfo))
    } catch {
      // Ignorar errores de sessionStorage
    }

    let isMounted = true

    const pollQueue = async () => {
      const data = await fetchQueueStatus(orderInfo.id_pedido)
      if (!isMounted || !data) return

      if (data.status === 'active' || data.queued === false) {
        if (data.status === 'canceled') {
          try {
            sessionStorage.removeItem(STORAGE_KEY)
          } catch {}
          navigate('/', { replace: true })
          return
        }

        try {
          sessionStorage.removeItem(STORAGE_KEY)
        } catch {}
        navigate('/confirmation', {
          replace: true,
          state: {
            success: true,
            piece: orderInfo.piece,
            id_pedido: orderInfo.id_pedido,
            fromQueue: true
          }
        })
        return
      }

      if (typeof data.position === 'number' && data.position > 0) {
        setPosition(data.position)
      }
    }

    pollQueue()
    const interval = setInterval(pollQueue, 2000)

    return () => {
      isMounted = false
      clearInterval(interval)
    }
  }, [navigate, orderInfo])

  const handleCancelWait = async () => {
    if (canceling) return
    setCanceling(true)
    if (orderInfo?.id_pedido) {
      await cancelQueuedOrder(orderInfo.id_pedido)
    }
    try {
      sessionStorage.removeItem(STORAGE_KEY)
    } catch {}
    navigate('/', { replace: true })
  }

  if (!orderInfo?.id_pedido) return null

  const piece = orderInfo.piece

  return (
    <div className="flex flex-col items-center justify-between min-h-[calc(100vh-24px)] w-full max-w-sm mx-auto select-none">
      {/* Barra decorativa superior */}
      <div className="w-full h-5 bg-[#b3d8ff] rounded-xl shrink-0" />

      {/* Logo Click-Go alineado a la derecha */}
      <div className="w-full flex justify-end pr-3 mt-1.5">
        <img
          src="/assets/logo_text.png"
          alt="Click-Go"
          className="h-9 object-contain drop-shadow-sm"
        />
      </div>

      {/* Aviso principal */}
      <div className="w-full px-3 mt-2">
        <div className="bg-amber-100 border-2 border-amber-400 rounded-2xl px-4 py-3 shadow-sm text-center">
          <p className="text-base font-extrabold text-amber-900 leading-snug">
            {orderInfo.message || 'Hay un pedido, te pondremos en espera'}
          </p>
        </div>
      </div>

      {/* Contenido central de espera */}
      <div className="flex flex-col items-center flex-grow justify-center w-full max-w-sm my-4">
        <h2 className="text-[26px] font-extrabold text-[#003b75] mb-4 text-center px-4 leading-tight tracking-tight">
          Pedido en espera
        </h2>

        <div className="relative w-48 h-48 rounded-[32px] flex items-center justify-center shadow-sm mb-5 bg-[#a6d1ff]">
          {piece?.img ? (
            <img
              src={piece.img}
              alt={piece.name}
              className="w-36 h-36 object-contain drop-shadow-xl opacity-90"
            />
          ) : (
            <img
              src="/assets/icon_espera.png"
              alt="En espera"
              className="w-24 h-24 object-contain animate-[pulse_2s_ease-in-out_infinite]"
            />
          )}

          {/* Insignia animada de espera */}
          <div className="absolute -bottom-3 -right-3 w-14 h-14 rounded-full bg-white shadow-md border-4 border-[#d8ecff] flex items-center justify-center">
            <img
              src="/assets/icon_espera.png"
              alt="Esperando turno"
              className="w-9 h-9 object-contain animate-[pulse_2s_ease-in-out_infinite]"
            />
          </div>
        </div>

        <h3 className="text-xl font-extrabold text-[#003b75] mb-1 text-center">
          Producto: {piece?.name || 'Tu pieza'}
        </h3>

        <div className="inline-flex items-center gap-2 bg-white/80 border border-blue-200 rounded-full px-4 py-1.5 mt-2 mb-3 shadow-xs">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-ping" />
          <span className="text-sm font-extrabold text-[#003b75]">
            {position === 1
              ? '1 pedido delante de ti'
              : `${position} pedidos delante de ti`}
          </span>
        </div>

        <p className="text-sm font-bold text-[#003b75]/80 text-center px-6 leading-snug">
          Por favor espera un momento. Cuando termine el pedido actual, tu pedido iniciará automáticamente.
        </p>
      </div>

      {/* Botón inferior para cancelar espera */}
      <div className="w-full flex justify-center px-2 mt-2">
        <button
          type="button"
          disabled={canceling}
          onClick={handleCancelWait}
          className="bg-white text-[#003b75] border-2 border-[#003b75] font-extrabold py-3 px-8 rounded-full shadow-md hover:bg-blue-50 w-full text-lg tracking-wide transition-all active:scale-95 disabled:opacity-60"
        >
          {canceling ? 'Cancelando...' : 'Cancelar espera'}
        </button>
      </div>

      {/* Barra decorativa inferior */}
      <div className="w-full h-5 bg-[#b3d8ff] rounded-xl mt-3 shrink-0" />
    </div>
  )
}
