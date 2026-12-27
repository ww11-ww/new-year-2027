/**
 * 2027 跨年祝福网页 · IndexedDB 永久照片与本地音乐存储引擎
 * 支持 45 个九宫格相框永久本地存图（点击/拖拽/批量导入）以及用户自选本地 MP3 持久保存
 */
(function (global) {
  'use strict';

  const DB_NAME = 'NewYear2027Story_DB';
  const DB_VERSION = 1;

  class StoryStore {
    constructor() {
      this.db = null;
    }

    open() {
      if (this.db) return Promise.resolve(this.db);
      return new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains('photos')) {
            db.createObjectStore('photos', { keyPath: 'slotId' });
          }
          if (!db.objectStoreNames.contains('bgm')) {
            db.createObjectStore('bgm', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('notes')) {
            db.createObjectStore('notes', { keyPath: 'key' });
          }
        };
        req.onsuccess = (e) => { this.db = e.target.result; resolve(this.db); };
        req.onerror = () => reject(req.error);
      });
    }

    async _tx(storeName, mode, fn) {
      const db = await this.open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        const req = fn(store);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }

    savePhoto(slotId, dataUrl) {
      return this._tx('photos', 'readwrite', (s) => s.put({ slotId, dataUrl, updatedAt: Date.now() }));
    }

    getAllPhotos() {
      return this._tx('photos', 'readonly', (s) => s.getAll());
    }

    deletePhoto(slotId) {
      return this._tx('photos', 'readwrite', (s) => s.delete(slotId));
    }

    saveBgm(file) {
      const name = file.name.replace(/\.[^.]+$/, '');
      return this._tx('bgm', 'readwrite', (s) => s.put({
        id: 'custom-bgm',
        name,
        blob: file,
        updatedAt: Date.now()
      }));
    }

    getBgm() {
      return this._tx('bgm', 'readonly', (s) => s.get('custom-bgm'));
    }

    deleteBgm() {
      return this._tx('bgm', 'readwrite', (s) => s.delete('custom-bgm'));
    }

    saveNote(key, val) {
      return this._tx('notes', 'readwrite', (s) => s.put({ key, val }));
    }

    async getAllNotes() {
      const rows = await this._tx('notes', 'readonly', (s) => s.getAll());
      const map = {};
      (rows || []).forEach((r) => { map[r.key] = r.val; });
      return map;
    }

    compressImage(file, maxEdge = 1280, quality = 0.86) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('读取失败'));
        reader.onload = () => {
          const img = new Image();
          img.onerror = () => reject(new Error('格式不支持'));
          img.onload = () => {
            let w = img.width, h = img.height;
            if (w > maxEdge || h > maxEdge) {
              if (w >= h) { h = Math.round((h * maxEdge) / w); w = maxEdge; }
              else { w = Math.round((w * maxEdge) / h); h = maxEdge; }
            }
            const c = document.createElement('canvas');
            c.width = w;
            c.height = h;
            c.getContext('2d').drawImage(img, 0, 0, w, h);
            resolve(c.toDataURL('image/jpeg', quality));
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(file);
      });
    }
  }

  global.NYStoryStore = new StoryStore();
})(window);
