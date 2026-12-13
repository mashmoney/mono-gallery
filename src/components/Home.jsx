import { useCallback, useMemo, useState } from 'react';

export default function Home({ showAuth, setShowAuth, authMode, setAuthMode, onLogin }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const isRegister = useMemo(() => authMode === 'register', [authMode]);

  const openModal = useCallback(
    (mode) => {
      setError('');
      setAuthMode(mode);
      setShowAuth(true);
    },
    [setAuthMode, setShowAuth]
  );

  const handleSubmit = useCallback(
    async (e) => {
      e.preventDefault();
      setError('');

      const url = isRegister ? '/api/register' : '/api/login';
      const body = isRegister ? { name, email, password } : { email, password };

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Ошибка входа');
        return;
      }

      setPassword('');
      onLogin(data.token);
    },
    [isRegister, name, email, password, onLogin]
  );

  return (
    <div id='background' className="relative min-h-screen w-full overflow-hidden bg-[#03040D] text-white flex flex-col">
      <header className="w-full max-w-[1340px] mx-auto px-5 sm:px-8 lg:px-10 pt-6 sm:pt-8 pb-4 flex items-center justify-between gap-4">
        <div className="text-[18px] sm:text-[21px] font-bold tracking-[-0.04em]">
          MONO GALLERY
        </div>

        <button
          type="button"
          onClick={() => openModal('login')}
          className="h-[44px] sm:h-[48px] min-w-[126px] sm:min-w-[146px] px-5 sm:px-7 rounded-full bg-[#4082D8] hover:bg-[#3573C6] text-white text-[14px] sm:text-[15px] font-medium inline-flex items-center gap-1 justify-center cursor-pointer"
        >
          <img src="../assets/icons/login.svg" alt="login-icon" />
          <span>Войти</span>
        </button>
      </header>

      <main className="flex-1 w-full max-w-[1340px] mx-auto px-5 sm:px-8 lg:px-10 flex flex-col lg:flex-row items-center lg:items-end justify-center lg:justify-between gap-8 pt-6 pb-14 sm:pb-20 lg:pb-[132px]">
        <div className="w-full lg:w-[46%] max-w-[560px] order-2 lg:order-1">
          <h1 className="text-[36px] sm:text-[50px] xl:text-[64px] font-bold leading-[1.03] tracking-[-0.04em]">
            Удобная
            <br />
            облачная галерея
          </h1>

          <p className="font-mono text-[12px] sm:text-[13px] leading-[1.6] text-[#D8DCE6] mt-4 sm:mt-5 max-w-[520px]">
            Храните свои воспоминания и незабываемые моменты в облаке. Загружайте сотни изображений и не бойтесь упустить момент.
          </p>

          <button
            type="button"
            onClick={() => openModal('register')}
            className="mt-7 sm:mt-8 h-[50px] sm:h-[54px] min-w-[192px] sm:min-w-[204px] px-7 sm:px-8 rounded-full bg-[#4082D8] hover:bg-[#3573C6] text-white text-[15px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <img src="../assets/icons/login.svg" alt="login-icon" />
            <span>Попробовать</span>
          </button>
        </div>

        <div className="w-full max-w-[440px] sm:max-w-[560px] lg:max-w-[780px] lg:w-[56%] order-1 lg:order-2 lg:self-center flex justify-center">
          <img
            src="/assets/glass-camera.png"
            alt="MONO GALLERY"
            className="w-full h-auto object-contain"
          />
        </div>
      </main>

      {showAuth && (
        <div
          onClick={() => setShowAuth(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[397px] rounded-[20px] bg-white px-6 sm:px-[30px] py-6 sm:py-[28px] text-[#111111]"
          >
            <div className="flex items-center justify-center gap-6 mb-5">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setError('');
                }}
                className={`pb-1 text-[15px] font-medium cursor-pointer ${
                  isRegister
                    ? 'text-[#4082D8] border-b-[1.5px] border-[#4082D8]'
                    : 'text-[#333333]'
                }`}
              >
                Регистрация
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setError('');
                }}
                className={`pb-1 text-[15px] font-medium cursor-pointer ${
                  !isRegister
                    ? 'text-[#4082D8] border-b-[1.5px] border-[#4082D8]'
                    : 'text-[#333333]'
                }`}
              >
                Вход
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {isRegister && (
                <div>
                  <label className="block text-[14px] font-medium mb-1.5">
                    Отображаемое имя
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Введите текст"
                    className="w-full h-[42px] rounded-[8px] bg-[#F4F4F4] px-3.5 text-[14px] outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-[14px] font-medium mb-1.5">
                  Почта
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Введите текст"
                  className="w-full h-[42px] rounded-[8px] bg-[#F4F4F4] px-3.5 text-[14px] outline-none"
                />
              </div>

              <div>
                <label className="block text-[14px] font-medium mb-1.5">
                  Пароль
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Введите текст"
                  className="w-full h-[42px] rounded-[8px] bg-[#F4F4F4] px-3.5 text-[14px] outline-none"
                />
              </div>

              {error && (
                <p className="text-[13px] text-[#D91E36] text-center">{error}</p>
              )}

              <button
                type="submit"
                className="w-full h-[44px] rounded-[8px] bg-[#4082D8] hover:bg-[#3573C6] text-white text-[14px] font-medium cursor-pointer"
              >
                Продолжить
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
