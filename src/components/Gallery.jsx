import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AuthImage from './AuthImage.jsx';

const months = [
  'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
];

function formatDate(str) {
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return str;
  return `${d.getDate()} ${months[d.getMonth()]}`;
}

export default function Gallery({ token, onLogout, onUnauthorized }) {
  const [images, setImages] = useState([]);
  const [categories, setCategories] = useState([]);
  const [filterCat, setFilterCat] = useState('');

  // модалка загрузки редактирования
  const [showUpload, setShowUpload] = useState(false);
  const [editId, setEditId] = useState(null);
  const [editFilename, setEditFilename] = useState('');
  const [title, setTitle] = useState('');
  const [catId, setCatId] = useState('');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [uploadError, setUploadError] = useState('');
  const fileInput = useRef(null);

  // модалка создания категории
  const [showCatModal, setShowCatModal] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [catError, setCatError] = useState('');

  // просмотр полной картинки
  const [openImg, setOpenImg] = useState(null);

  const loadCategories = useCallback(async () => {
    const res = await fetch('/api/categories', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 401) return onUnauthorized();
    const data = await res.json();
    setCategories(data);
  }, [token, onUnauthorized]);

  const loadImages = useCallback(async () => {
    const url = filterCat ? `/api/images?category_id=${filterCat}` : '/api/images';
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 401) return onUnauthorized();
    const data = await res.json();
    setImages(data);
  }, [token, filterCat, onUnauthorized]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    loadImages();
  }, [loadImages]);

  const cards = useMemo(() => {
    return images.map((item) => ({
      ...item,
      dateText: formatDate(item.upload_date),
      catText: item.category_name || 'Без категории',
    }));
  }, [images]);

  const openNewUpload = useCallback(() => {
    setEditId(null);
    setEditFilename('');
    setTitle('');
    setCatId('');
    setFile(null);
    setPreview('');
    setUploadError('');
    setShowUpload(true);
  }, []);

  const openEditUpload = useCallback((item) => {
    setEditId(item.id);
    setEditFilename(item.filename);
    setTitle(item.title);
    setCatId(item.category_id ? String(item.category_id) : '');
    setFile(null);
    setPreview('');
    setUploadError('');
    setShowUpload(true);
  }, []);

  const handleFileChange = useCallback((e) => {
    const chosen = e.target.files[0];
    if (!chosen) return;
    setUploadError('');

    if (!['image/jpeg', 'image/png', 'image/gif'].includes(chosen.type)) {
      setUploadError('Можно выбрать только JPG, PNG или GIF');
      return;
    }
    if (chosen.size > 10 * 1024 * 1024) {
      setUploadError('Максимальный размер файла 10 МБ');
      return;
    }

    setFile(chosen);
    setPreview(URL.createObjectURL(chosen));
  }, []);

  const handleSaveImage = useCallback(
    async (e) => {
      e.preventDefault();
      setUploadError('');

      if (!title.trim()) {
        setUploadError('Введите название');
        return;
      }
      if (!editId && !file) {
        setUploadError('Выберите файл (JPG, PNG, GIF)');
        return;
      }

      const form = new FormData();
      form.append('title', title.trim());
      if (catId) form.append('category_id', catId);
      if (file) form.append('file', file);

      const url = editId ? `/api/images/${editId}` : '/api/images';
      const method = editId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });

      if (res.status === 401) return onUnauthorized();
      const data = await res.json();
      if (!res.ok) {
        setUploadError(data.error || 'Ошибка сохранения');
        return;
      }

      setShowUpload(false);
      loadImages();
    },
    [title, editId, file, catId, token, onUnauthorized, loadImages]
  );

  const handleDelete = useCallback(
    async (id) => {
      const res = await fetch(`/api/images/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) return onUnauthorized();
      loadImages();
    },
    [token, onUnauthorized, loadImages]
  );

  const handleCreateCategory = useCallback(
    async (e) => {
      e.preventDefault();
      setCatError('');
      if (!newCatName.trim()) {
        setCatError('Введите название категории');
        return;
      }

      const res = await fetch('/api/categories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: newCatName.trim() }),
      });

      if (res.status === 401) return onUnauthorized();
      const data = await res.json();
      if (!res.ok) {
        setCatError(data.error || 'Ошибка');
        return;
      }

      setNewCatName('');
      setShowCatModal(false);
      loadCategories();
    },
    [newCatName, token, onUnauthorized, loadCategories]
  );

  return (
    <div className="min-h-screen w-full bg-[#060615] text-white">
      <div className="w-full max-w-[1314px] mx-auto px-4 sm:px-6 lg:px-8 min-[1380px]:px-0 pb-14">
        <header className="pt-6 sm:pt-7 pb-6 sm:pb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-5 sm:gap-9">
            <h1 className="text-[22px] sm:text-[26px] font-bold">Личный кабинет</h1>

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1 text-[14px] sm:text-[15px] font-medium text-[#E00120] hover:text-[#FF2946] cursor-pointer"
            >
              <img src="../assets/icons/logout.svg" alt="login-icon" />
              <span className="border-b border-[#E00120]">Выйти</span>
            </button>
          </div>

          <button
            type="button"
            onClick={openNewUpload}
            className="h-[44px] sm:h-[46px] px-5 sm:px-7 rounded-full bg-[#4082D8] hover:bg-[#3573C6] text-white text-[14px] sm:text-[15px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <img src="../assets/icons/upload.svg" alt="login-icon" />
            <span>Загрузить изображение</span>
          </button>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <h2 className="text-[16px] sm:text-[18px] font-semibold">Мои изображения</h2>

          <div className="flex flex-wrap items-center gap-4 sm:gap-7">
            <button
              type="button"
              onClick={() => {
                setNewCatName('');
                setCatError('');
                setShowCatModal(true);
              }}
              className="inline-flex items-center gap-1 text-[14px] sm:text-[15px] text-white/90 hover:text-white cursor-pointer"
            >
              <span>Создать категорию</span>
              <img src="../assets/icons/plus.svg" alt="login-icon" />
              <span className="inline-block w-[14px] h-[14px] shrink-0" />
            </button>

            <div className="inline-flex items-center gap-1.5">
              <select
                value={filterCat}
                onChange={(e) => setFilterCat(e.target.value)}
                className="bg-[#060615] text-white text-[14px] sm:text-[15px] outline-none cursor-pointer"
              >
                <option value="">Все категории</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              <span className="inline-block w-[10px] h-[10px] shrink-0" />
            </div>
          </div>
        </div>

        {cards.length === 0 ? (
          <div className="w-full rounded-[14px] bg-[#0B0B26] border border-[#272727] py-16 px-6 text-center">
            <p className="text-[16px] font-medium">Пока нет изображений</p>
            <p className="mt-1 text-[14px] text-[#8E90A6]">
              Нажмите «Загрузить изображение», чтобы добавить первую картинку.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-3 xl:gap-x-[8px] gap-y-[20px]">
            {cards.map((item) => (
              <div
                key={item.id}
                className="rounded-[12px] overflow-hidden bg-[#0B0B26] border border-[#272727] flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => setOpenImg(item)}
                  className="block w-full h-[175px] sm:h-[160px] xl:h-[150px] bg-[#101030] cursor-pointer"
                >
                  <AuthImage
                    id={item.id}
                    filename={item.filename}
                    token={token}
                    alt={item.title}
                    className="w-full h-full object-cover"
                  />
                </button>

                <div className="px-4 pt-3 pb-3.5 flex flex-col justify-between min-h-[100px]">
                  <div>
                    <h3 className="text-[15px] font-semibold truncate">{item.title}</h3>
                    <div className="flex items-center gap-3 mt-1 text-[13px] text-[#8E90A6]">
                      <span className="truncate">{item.catText}</span>
                      <span className="shrink-0">{item.dateText}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 mt-3 text-[13px] text-[#7D7F96]">
                    <button
                      type="button"
                      onClick={() => setOpenImg(item)}
                      className="hover:text-white cursor-pointer"
                    >
                      Открыть
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditUpload(item)}
                      className="hover:text-[#4082D8] cursor-pointer"
                    >
                      Изменить
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="hover:text-[#E00120] cursor-pointer"
                    >
                      Удалить
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showUpload && (
        <div
          onClick={() => setShowUpload(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[397px] rounded-[20px] bg-white px-6 sm:px-[30px] py-6 sm:py-[28px] text-[#111111]"
          >
            <form onSubmit={handleSaveImage} className="space-y-4">
              <div>
                <label className="block text-[14px] font-medium mb-1.5">
                  Отображаемое имя
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Введите текст"
                  className="w-full h-[42px] rounded-[8px] bg-[#F4F4F4] px-3.5 text-[14px] outline-none"
                />
              </div>

              <div>
                <label className="block text-[14px] font-medium mb-1.5">
                  Категория
                </label>
                <div className="flex items-center rounded-[8px] bg-[#F4F4F4] px-3.5 h-[42px]">
                  <select
                    value={catId}
                    onChange={(e) => setCatId(e.target.value)}
                    className="w-full bg-transparent text-[14px] text-[#333333] outline-none cursor-pointer"
                  >
                    <option value="">Без категории</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <span className="block text-[14px] font-medium mb-1.5">
                  Загрузите изображение
                </span>

                <input
                  ref={fileInput}
                  type="file"
                  accept="image/jpeg,image/png,image/gif"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <div
                  onClick={() => fileInput.current.click()}
                  className="w-full h-[196px] rounded-[10px] bg-[#F4F4F4] hover:bg-[#ECECEC] flex flex-col items-center justify-center gap-3 overflow-hidden cursor-pointer"
                >
                  {preview ? (
                    <img src={preview} alt="Превью" className="w-full h-full object-cover" />
                  ) : editId ? (
                    <AuthImage
                      id={editId}
                      filename={editFilename}
                      token={token}
                      alt={title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <>
                      <img src="../assets/icons/image.svg" alt="login-icon" />
                      <span className="text-[13px] text-[#555555] underline">
                        Выбрать файл JPG, PNG, GIF
                      </span>
                    </>
                  )}
                </div>
              </div>

              {uploadError && (
                <p className="text-[13px] text-[#D91E36] text-center">{uploadError}</p>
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

      {showCatModal && (
        <div
          onClick={() => setShowCatModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[397px] rounded-[20px] bg-white px-6 sm:px-[30px] py-6 sm:py-[28px] text-[#111111]"
          >
            <h3 className="text-[16px] font-semibold text-center mb-5">
              Создать категорию
            </h3>
            <form onSubmit={handleCreateCategory} className="space-y-4">
              <div>
                <label className="block text-[14px] font-medium mb-1.5">
                  Название категории
                </label>
                <input
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="Введите текст"
                  className="w-full h-[42px] rounded-[8px] bg-[#F4F4F4] px-3.5 text-[14px] outline-none"
                />
              </div>

              {catError && (
                <p className="text-[13px] text-[#D91E36] text-center">{catError}</p>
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

      {openImg && (
        <div
          onClick={() => setOpenImg(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[780px] rounded-[16px] overflow-hidden bg-[#0B0B26] border border-[#272727]"
          >
            <div className="w-full max-h-[68vh] bg-[#060615] flex items-center justify-center">
              <AuthImage
                id={openImg.id}
                filename={openImg.filename}
                token={token}
                alt={openImg.title}
                className="w-full h-full max-h-[68vh] object-contain"
              />
            </div>

            <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-[17px] font-semibold">{openImg.title}</h3>
                <p className="text-[13px] text-[#8E90A6] mt-0.5">
                  {openImg.catText} · {openImg.dateText}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpenImg(null)}
                className="px-4 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-[13px] cursor-pointer"
              >
                Закрыть
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
