import { lazy, Suspense, useState, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { SessionProvider, useSession } from './lib/session'
import { ToastProvider } from './lib/toast'
import { TransitionProvider } from './components/Transition'
import { PicoProvider } from './components/Pico'
import { Layout } from './components/Layout'
import { Loading } from './components/ui'
import { picoUrl } from './pixel/sprites'
import Home from './pages/Home'
import { Boot, shouldBoot } from './components/Boot'

const Hall = lazy(() => import('./pages/Hall'))
const Halls = lazy(() => import('./pages/Halls'))
const Product = lazy(() => import('./pages/Product'))
const Shop = lazy(() => import('./pages/Shop'))
const KujiList = lazy(() => import('./pages/KujiList'))
const Kuji = lazy(() => import('./pages/Kuji'))
const Cart = lazy(() => import('./pages/Cart'))
const Checkout = lazy(() => import('./pages/Checkout'))
const Auth = lazy(() => import('./pages/Auth'))
const My = lazy(() => import('./pages/my/My'))
const Admin = lazy(() => import('./pages/admin/Admin'))
const NotFound = lazy(() => import('./pages/NotFound'))
const info = () => import('./pages/Info')
const NewsList = lazy(() => info().then((m) => ({ default: m.NewsList })))
const NewsDetail = lazy(() => info().then((m) => ({ default: m.NewsDetail })))
const Release = lazy(() => info().then((m) => ({ default: m.Release })))
const Guide = lazy(() => info().then((m) => ({ default: m.Guide })))
const Faq = lazy(() => info().then((m) => ({ default: m.Faq })))
const KujiRules = lazy(() => info().then((m) => ({ default: m.KujiRules })))
const About = lazy(() => info().then((m) => ({ default: m.About })))
const Contact = lazy(() => info().then((m) => ({ default: m.Contact })))
const Privacy = lazy(() => info().then((m) => ({ default: m.Privacy })))
const Terms = lazy(() => info().then((m) => ({ default: m.Terms })))
const Credits = lazy(() => info().then((m) => ({ default: m.Credits })))

function Splash() {
  return <div className="splash"><img src={picoUrl(8)} alt="" width={96} height={96} /><b>8 BIT TOYS</b><span>讀取中…</span></div>
}

function RequireLogin({ children, role }: { children: ReactNode; role?: 'admin' }) {
  const { me } = useSession()
  const loc = useLocation()
  if (!me) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />
  if (role && me.role !== role) return <Navigate to="/" replace />
  return <>{children}</>
}

export default function App() {
  const [boot, setBoot] = useState(shouldBoot)
  return (
    <BrowserRouter>
      {boot && <Boot onDone={() => setBoot(false)} />}
      <SessionProvider splash={boot ? <div className="splash" /> : <Splash />}>
        <ToastProvider>
          <TransitionProvider>
            <PicoProvider>
              <Suspense fallback={<Loading />}>
                <Routes>
                  <Route path="/admin/*" element={<RequireLogin role="admin"><Admin /></RequireLogin>} />
                  <Route element={<Layout />}>
                    <Route index element={<Home />} />
                    <Route path="halls" element={<Halls />} />
                    <Route path="hall/:hall" element={<Hall />} />
                    <Route path="p/:id" element={<Product />} />
                    <Route path="shop" element={<Shop />} />
                    <Route path="kuji" element={<KujiList />} />
                    <Route path="kuji/:id" element={<Kuji />} />
                    <Route path="cart" element={<Cart />} />
                    <Route path="checkout" element={<RequireLogin><Checkout /></RequireLogin>} />
                    <Route path="login" element={<Auth mode="login" />} />
                    <Route path="register" element={<Auth mode="register" />} />
                    <Route path="my/*" element={<RequireLogin><My /></RequireLogin>} />
                    <Route path="news" element={<NewsList />} />
                    <Route path="news/:id" element={<NewsDetail />} />
                    <Route path="release" element={<Release />} />
                    <Route path="guide" element={<Guide />} />
                    <Route path="faq" element={<Faq />} />
                    <Route path="kuji-rules" element={<KujiRules />} />
                    <Route path="about" element={<About />} />
                    <Route path="contact" element={<Contact />} />
                    <Route path="privacy" element={<Privacy />} />
                    <Route path="terms" element={<Terms />} />
                    <Route path="credits" element={<Credits />} />
                    <Route path="*" element={<NotFound />} />
                  </Route>
                </Routes>
              </Suspense>
            </PicoProvider>
          </TransitionProvider>
        </ToastProvider>
      </SessionProvider>
    </BrowserRouter>
  )
}
