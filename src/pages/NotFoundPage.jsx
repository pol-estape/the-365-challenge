import { ArrowLeft, Compass } from 'lucide-react'
import { Link } from 'react-router'
import PageHeading from '../components/PageHeading.jsx'

export default function NotFoundPage({
  title = 'No hem trobat aquesta pàgina',
  to = '/',
  label = 'Torna al tauler',
}) {
  return (
    <>
      <PageHeading icon={Compass} title={title} />
      <Link to={to} className="primary-button"><ArrowLeft size={17} aria-hidden="true" /> {label}</Link>
    </>
  )
}
