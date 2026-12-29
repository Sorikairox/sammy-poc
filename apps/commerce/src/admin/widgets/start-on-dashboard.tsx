import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { useEffect } from "react"
import { useLocation, useNavigate } from "react-router-dom"

/** Medusa opens the order list after signing in, unless another page sent the user here. */
const StartOnDashboard = () => {
  const { state } = useLocation()
  const navigate = useNavigate()
  const from = state?.from?.pathname
  const isGoingHome = !from || from === "/"

  useEffect(() => {
    if (isGoingHome) {
      navigate("/login", { replace: true, state: { from: { pathname: "/counter" } } })
    }
  }, [isGoingHome, navigate])

  return null
}

export const config = defineWidgetConfig({ zone: "login.before" })

export default StartOnDashboard
