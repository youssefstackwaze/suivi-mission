import { useNavigate } from 'react-router'
import { useLogout } from '../api/hooks'

export function LogoutButton() {
  const logout = useLogout()
  const navigate = useNavigate()
  return (
    <button
      type="button"
      className="btn"
      onClick={async () => {
        await logout()
        navigate('/login')
      }}
    >
      Déconnexion
    </button>
  )
}
