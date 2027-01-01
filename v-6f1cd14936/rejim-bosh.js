// Sahifa chizilishidan oldin ishlaydi: tungi rejimda oq chaqnash bo'lmaydi.
try { if (localStorage.getItem("moliya-rejim") === "tun") document.documentElement.classList.add("dark"); } catch { /* xotira yopiq: kunduzgi */ }
