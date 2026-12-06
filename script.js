/* =========================================================
   REAL PERJALANAN REPORT
   BBM KRP - PERTAMINA JAMBI
========================================================= */

const API_REAL_PERJALANAN =
"https://script.google.com/macros/s/AKfycbwjtytxeYgaHbdowGoX7FpgBHheFt5jM-jP5N71CUdFgK74PoY68gepkZQx2rvHnRiNUw/exec";

let realPerjalananCache = [];
let realPerjalananBiodataCache = [];

// =========================================================
// LOAD DATA BBM DAN BIODATA
// =========================================================


/* =========================================================
   LOAD DATA BBM DAN BIODATA
   DENGAN LOADING OVERLAY
========================================================= */

async function loadRealPerjalananReport() {

  const tbody = document.getElementById(
    "realPerjalananTableBody"
  );

  const overlay = document.getElementById(
    "filterLoadingOverlay"
  );

  const loadingText = document.getElementById(
    "filterLoadingText"
  );

  const button = document.getElementById(
    "btnLoadRealPerjalanan"
  );

  if (!tbody) {
    console.error(
      "Tabel realPerjalananTableBody tidak ditemukan!"
    );
    return;
  }

  // =====================================================
  // TAMPILKAN LOADER
  // =====================================================

  if (overlay) {
    overlay.classList.add("active");
  }

  if (button) {
    button.disabled = true;
    button.innerHTML = "⏳ Memuat...";
  }

  if (loadingText) {
    loadingText.textContent =
      "Sedang mengambil seluruh data...";
  }

  tbody.innerHTML = `
    <tr>
      <td colspan="6">
        Memuat database kendaraan...
      </td>
    </tr>
  `;

  // Beri kesempatan browser menampilkan overlay
  await new Promise(resolve => setTimeout(resolve, 50));

  try {

    // =================================================
    // AMBIL DATA BBM JIKA CACHE KOSONG
    // =================================================

    if (realPerjalananCache.length === 0) {

      if (loadingText) {
        loadingText.textContent =
          "Mengambil database BBM kendaraan...";
      }

      const responseBBM = await fetch(
        API_REAL_PERJALANAN + "?action=getalldata"
      );

      if (!responseBBM.ok) {
        throw new Error(
          "Gagal mengambil database BBM"
        );
      }

      const dataBBM = await responseBBM.json();

      realPerjalananCache = Array.isArray(dataBBM)
        ? dataBBM
        : Array.isArray(dataBBM.data)
          ? dataBBM.data
          : [];

    }

    // =================================================
    // AMBIL BIODATA JIKA CACHE KOSONG
    // =================================================

    if (realPerjalananBiodataCache.length === 0) {

      if (loadingText) {
        loadingText.textContent =
          "Mengambil foto dan identitas kendaraan...";
      }

      const responseBio = await fetch(
        API_REAL_PERJALANAN + "?action=readbiodata"
      );

      if (!responseBio.ok) {
        throw new Error(
          "Gagal mengambil Biodata"
        );
      }

      const dataBio = await responseBio.json();

      realPerjalananBiodataCache =
        Array.isArray(dataBio) ? dataBio :
        Array.isArray(dataBio.data) ? dataBio.data :
        Array.isArray(dataBio.biodata) ? dataBio.biodata :
        Array.isArray(dataBio.rows) ? dataBio.rows : [];

    }

    // =================================================
    // RENDER REPORT
    // =================================================

    if (loadingText) {
      loadingText.textContent =
        "Menghitung dan menyusun laporan kendaraan...";
    }

    console.log(
      "DATA BBM:",
      realPerjalananCache
    );

    console.log(
      "DATA BIODATA:",
      realPerjalananBiodataCache
    );

    renderRangeReport();

    if (loadingText) {
      loadingText.textContent =
        "Report berhasil ditampilkan!";
    }

  } catch (error) {

    console.error(
      "ERROR REAL PERJALANAN:",
      error
    );

    tbody.innerHTML = `
      <tr>
        <td colspan="6">
          Gagal mengambil data: ${error.message}
        </td>
      </tr>
    `;

  } finally {

    // =================================================
    // SEMBUNYIKAN LOADER SETELAH PROSES SELESAI
    // =================================================

    if (overlay) {
      overlay.classList.remove("active");
    }

    if (button) {
      button.disabled = false;
      button.innerHTML = "🔍 Tampilkan";
    }

  }

}


// =========================================================
// MENCARI FOTO DARI SHEET BIODATA
// PENCARIAN BERDASARKAN FLEET CODE
// =========================================================


function getRealVehiclePhoto(nopol) {

  // Nomor polisi lengkap dari database BBM
  const targetNopol = String(nopol || "")
    .trim()
    .replace(/\s+/g, " ")
    .toUpperCase();

  // Fleet Code dari Sheet Biodata kolom C
  const bio = realPerjalananBiodataCache.find(item => {

    const fleetCode = String(
      item.fleetCode || ""
    )
      .trim()
      .replace(/\s+/g, " ")
      .toUpperCase();

    return fleetCode === targetNopol;
  });

  if (!bio) {
    console.warn(
      "BIODATA TIDAK DITEMUKAN:",
      targetNopol
    );
    return "";
  }

  // Foto kendaraan dari kolom G Sheet Biodata
  const photo = String(
    bio.photoKendaraan || ""
  ).trim();

  console.log("KENDARAAN COCOK:", bio.fleetCode);
  console.log("FOTO KENDARAAN:", photo);

  return photo;
}

// =========================================================
// FORMAT ANGKA
// =========================================================

function formatRealKM(value) {

  return Number(value || 0).toLocaleString("id-ID");

}

// =========================================================
// RENDER REPORT BERDASARKAN TANGGAL
// =========================================================

function renderRangeReport() {

  const tbody = document.getElementById(
    "realPerjalananTableBody"
  );

  if (!tbody) return;

  tbody.innerHTML = "";

  const fromVal = document.getElementById("dateFrom").value;
  const toVal = document.getElementById("dateTo").value;

  if (!fromVal || !toVal) {

    tbody.innerHTML = `
      <tr><td colspan="6">Silakan pilih rentang tanggal</td></tr>
    `;

    return;
  }

  const dateFrom = new Date(fromVal + "T00:00:00");
  const dateTo = new Date(toVal + "T23:59:59.999");

  if (dateFrom > dateTo) {

    tbody.innerHTML = `
      <tr><td colspan="6">Tanggal awal melebihi tanggal akhir</td></tr>
    `;

    return;
  }

  const recap = {};
  const LIMIT = 10000;

  // -----------------------------------------
  // REKAP KM AKHIR TERBESAR PER NOPOL
  // -----------------------------------------

  realPerjalananCache.forEach(row => {

    const dateRaw = row["Date"];
    const nopol = String(row["KRP-Nopol"] || "").trim();
    const kmAkhir = Number(row["KM akhir"]) || 0;

    if (!dateRaw || !nopol || kmAkhir <= 0) return;

    const date = new Date(dateRaw);

    if (isNaN(date.getTime())) return;

    if (date < dateFrom || date > dateTo) return;

    if (!recap[nopol] || kmAkhir > recap[nopol]) {
      recap[nopol] = kmAkhir;
    }

  });

  // -----------------------------------------
  // TIDAK ADA DATA
  // -----------------------------------------

  if (Object.keys(recap).length === 0) {

    tbody.innerHTML = `
      <tr><td colspan="6">Tidak ada data pada rentang ini</td></tr>
    `;

    return;
  }

  // -----------------------------------------
  // TAMPILKAN SEMUA KENDARAAN
  // -----------------------------------------

  Object.entries(recap)

    .sort((a, b) => b[1] - a[1])

    .forEach(([nopol, totalKM]) => {

      const photo = getRealVehiclePhoto(nopol);

      const tr = document.createElement("tr");

      // FOTO
      const photoCell = photo
        ? `
          <img
            src="${photo}"
            class="real-vehicle-photo"
            alt="Foto kendaraan"
            loading="lazy"
            onerror="this.style.display='none';this.nextElementSibling.style.display='flex';"
          >
          <div class="real-no-photo" style="display:none">
            NO PHOTO
          </div>
        `
        : `
          <div class="real-no-photo">NO PHOTO</div>
        `;

      // HITUNG SERVIS
      const sisaKM = LIMIT - (totalKM % LIMIT || LIMIT);

      let status = "🟢 Aman";
      let cls = "safe";
      let estimasi = `± ${formatRealKM(sisaKM)} KM lagi`;

      if (sisaKM <= 500) {

        status = "🔴 Harus Servis";
        cls = "danger";
        estimasi = `Segera Servis (≤ ${formatRealKM(sisaKM)} KM)`;

      } else if (sisaKM <= 1000) {

        status = "⚠️ Mendekati Servis";
        cls = "warning";

      }

      tr.className = cls;

      tr.innerHTML = `
        <td>${photoCell}</td>
        <td><strong>${nopol}</strong></td>
        <td>${formatRealKM(totalKM)} KM</td>
        <td>${formatRealKM(sisaKM)} KM</td>
        <td>${estimasi}</td>
        <td>
          <span class="status ${cls}">
            ${status}
          </span>
        </td>
      `;

      tbody.appendChild(tr);

    });

  console.log(
    "REPORT BERHASIL:",
    Object.keys(recap).length,
    "kendaraan"
  );

}

// =========================================================
// REFRESH DATA TERBARU
// =========================================================

async function refreshRealPerjalananReport() {

  realPerjalananCache = [];
  realPerjalananBiodataCache = [];

  await loadRealPerjalananReport();

}



/* =========================================================
   DOWNLOAD EXCEL REAL PERJALANAN
   FOTO KENDARAAN SESUAI CELL MASING-MASING
========================================================= */

async function downloadRealPerjalananExcel() {

  const table = document.getElementById("realPerjalananTable");

  if (!table) {
    alert("Tabel Real Perjalanan tidak ditemukan!");
    return;
  }

  if (typeof ExcelJS === "undefined") {
    alert("Library ExcelJS belum berhasil dimuat!");
    return;
  }

  const button = document.querySelector(
    '#realPerjalananReportSection button[onclick*="downloadRealPerjalananExcel"]'
  );

  const originalText = button ? button.innerHTML : "";

  try {

    if (button) {
      button.disabled = true;
      button.innerHTML = "⏳ Membuat Excel...";
    }

    const workbook = new ExcelJS.Workbook();

    workbook.creator = "Fuel Efficiency Monitoring System";
    workbook.subject = "Report Total Real Perjalanan";
    workbook.title = "REPORT TOTAL REAL PERJALANAN";
    workbook.created = new Date();

    const worksheet = workbook.addWorksheet("Real Perjalanan");

    /* =====================================================
       JUDUL REPORT
    ===================================================== */

    worksheet.mergeCells("A1:F1");

    const title = worksheet.getCell("A1");

    title.value = "REPORT TOTAL REAL PERJALANAN";

    title.font = {
      name: "Arial",
      size: 16,
      bold: true,
      color: { argb: "FFFFFFFF" }
    };

    title.alignment = {
      horizontal: "center",
      vertical: "middle"
    };

    title.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF123D68" }
    };

    worksheet.getRow(1).height = 32;


    /* =====================================================
       HEADER KOLOM
    ===================================================== */

    const headers = [
      "PHOTO KENDARAAN",
      "NOPOL",
      "TOTAL KM",
      "SISA KM",
      "ESTIMASI SERVIS",
      "STATUS"
    ];

    worksheet.addRow(headers);

    const headerRow = worksheet.getRow(2);

    headerRow.height = 28;

    headerRow.eachCell(cell => {

      cell.font = {
        bold: true,
        color: { argb: "FFFFFFFF" },
        size: 11
      };

      cell.alignment = {
        horizontal: "center",
        vertical: "middle"
      };

      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF167ACB" }
      };

      cell.border = {
        top: { style: "thin", color: { argb: "FFB5DFFF" } },
        bottom: { style: "thin", color: { argb: "FFB5DFFF" } },
        left: { style: "thin", color: { argb: "FFB5DFFF" } },
        right: { style: "thin", color: { argb: "FFB5DFFF" } }
      };

    });


    /* =====================================================
       LEBAR KOLOM
    ===================================================== */

    worksheet.columns = [
      { width: 25 },
      { width: 23 },
      { width: 17 },
      { width: 17 },
      { width: 23 },
      { width: 20 }
    ];


    /* =====================================================
       KONVERSI FOTO KE BASE64
       SUPPORT GITHUB RAW DAN FOTO LAINNYA
    ===================================================== */

    async function imageToBase64(url) {

      if (!url) return null;

      try {

        let imageUrl = String(url).trim();

        /* KONVERSI LINK GITHUB BLOB KE RAW */
        if (
          imageUrl.includes("github.com/") &&
          imageUrl.includes("/blob/")
        ) {

          imageUrl = imageUrl
            .replace(
              "https://github.com/",
              "https://raw.githubusercontent.com/"
            )
            .replace("/blob/", "/")
            .replace("?raw=true", "")
            .split("?")[0];

        }

        console.log("Mengambil foto:", imageUrl);

        const response = await fetch(imageUrl, {
          method: "GET",
          mode: "cors",
          cache: "no-cache"
        });

        if (!response.ok) {
          throw new Error("HTTP Error: " + response.status);
        }

        const blob = await response.blob();

        if (!blob.type.startsWith("image/")) {
          throw new Error("File yang diterima bukan gambar");
        }

        let extension;

        if (blob.type.includes("png")) {

          extension = "png";

        } else if (
          blob.type.includes("jpeg") ||
          blob.type.includes("jpg")
        ) {

          extension = "jpeg";

        } else {

          throw new Error(
            "Format gambar tidak didukung: " + blob.type
          );

        }

        const base64 = await new Promise((resolve, reject) => {

          const reader = new FileReader();

          reader.onload = () => resolve(reader.result);

          reader.onerror = () => reject(
            new Error("Gagal mengubah foto menjadi Base64")
          );

          reader.readAsDataURL(blob);

        });

        return {
          base64: base64,
          extension: extension
        };

      } catch (error) {

        console.error(
          "Foto tidak dapat dimasukkan:",
          url,
          error
        );

        return null;

      }

    }


    /* =====================================================
       AMBIL SEMUA BARIS DATA
    ===================================================== */

    const rows = Array.from(
      table.querySelectorAll("tbody tr")
    );

    let totalFotoBerhasil = 0;
    let totalKendaraan = 0;

    for (const tr of rows) {

      const cells = Array.from(
        tr.querySelectorAll("td")
      );

      if (cells.length < 6) continue;

      const image = cells[0].querySelector("img");

      const rowData = [
        "",
        cells[1].innerText.trim(),
        cells[2].innerText.trim(),
        cells[3].innerText.trim(),
        cells[4].innerText.trim(),
        cells[5].innerText.trim()
      ];

      /* ABAIKAN BARIS PESAN KOSONG */
      if (
        !rowData[1] ||
        rowData[1].includes("Pilih tanggal")
      ) {
        continue;
      }


      /* =================================================
         BUAT BARIS EXCEL
      ================================================= */

      const excelRow = worksheet.addRow(rowData);

      // Tinggi baris untuk foto
      excelRow.height = 85;

      excelRow.eachCell(cell => {

        cell.font = {
          name: "Arial",
          size: 10,
          color: { argb: "FF17344F" }
        };

        cell.alignment = {
          horizontal: "center",
          vertical: "middle",
          wrapText: true
        };

        cell.border = {
          top: { style: "thin", color: { argb: "FFD0E5F5" } },
          bottom: { style: "thin", color: { argb: "FFD0E5F5" } },
          left: { style: "thin", color: { argb: "FFD0E5F5" } },
          right: { style: "thin", color: { argb: "FFD0E5F5" } }
        };

        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: {
            argb: totalKendaraan % 2 === 0
              ? "FFEAF5FC"
              : "FFFFFFFF"
          }
        };

      });


      /* =================================================
         MASUKKAN FOTO SESUAI CELL MASING-MASING
      ================================================= */

      if (image && image.src) {

        const photo = await imageToBase64(image.src);

        if (photo) {

          const imageId = workbook.addImage({
            base64: photo.base64,
            extension: photo.extension
          });

          // Nomor baris Excel aktual
          const actualRow = excelRow.number;

          /*
             Kolom A = PHOTO KENDARAAN
             Foto dipasang berdasarkan baris aktual.
          */

          worksheet.addImage(imageId, {

            tl: {
              col: 0.25,
              row: actualRow - 1
              
            },

            ext: {
              width: 175,
              height: 108
            },

            editAs: "oneCell"

          });

          totalFotoBerhasil++;

        } else {

          worksheet.getCell(
            `A${excelRow.number}`
          ).value = "Foto tidak tersedia";

        }

      } else {

        worksheet.getCell(
          `A${excelRow.number}`
        ).value = "Tidak ada foto";

      }

      totalKendaraan++;

    }


    /* =====================================================
       PENGATURAN TAMPILAN EXCEL
    ===================================================== */

    worksheet.views = [
      {
        state: "frozen",
        xSplit: 1,
        ySplit: 2
      }
    ];

    worksheet.autoFilter = {
      from: "A2",
      to: "F2"
    };


    /* =====================================================
       GENERATE FILE EXCEL
    ===================================================== */

    const buffer = await workbook.xlsx.writeBuffer();

    const blob = new Blob(
      [buffer],
      {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;

    link.download =
      "REPORT_TOTAL_REAL_PERJALANAN.xlsx";

    document.body.appendChild(link);

    link.click();

    link.remove();

    // Beri waktu browser memulai download sebelum URL dilepas
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);


    /* =====================================================
       NOTIFIKASI DOWNLOAD
    ===================================================== */

    alert(
      "Download Excel berhasil!\n\n" +
      "Jumlah kendaraan: " + totalKendaraan +
      "\nFoto berhasil dimasukkan: " + totalFotoBerhasil
    );

  } catch (error) {

    console.error("Download Excel error:", error);

    alert(
      "Gagal membuat Excel: " + error.message
    );

  } finally {

    if (button) {
      button.disabled = false;
      button.innerHTML = originalText;
    }

  }

}