      const daySelect = document.getElementById("dob-day");
      const monthSelect = document.getElementById("dob-month");
      const yearSelect = document.getElementById("dob-year");
      const currentYear = new Date().getFullYear();

      function addPlaceholder(select, text) {
        select.replaceChildren(new Option(text, ""));
      }

      addPlaceholder(daySelect, "DD");
      addPlaceholder(monthSelect, "MM");
      addPlaceholder(yearSelect, "YYYY");

      for (let month = 1; month <= 12; month++) {
        monthSelect.add(new Option(String(month).padStart(2, "0"), month));
      }

      for (let year = currentYear; year >= 1900; year--) {
        yearSelect.add(new Option(year, year));
      }

      function updateDays() {
        const selectedDay = daySelect.value;
        const month = Number(monthSelect.value);
        const year = Number(yearSelect.value);
        const daysInMonth = month && year
          ? new Date(year, month, 0).getDate()
          : 31;

        addPlaceholder(daySelect, "DD");
        for (let day = 1; day <= daysInMonth; day++) {
          daySelect.add(new Option(String(day).padStart(2, "0"), day));
        }

        if (selectedDay && Number(selectedDay) <= daysInMonth) {
          daySelect.value = selectedDay;
        }
      }

      monthSelect.addEventListener("change", updateDays);
      yearSelect.addEventListener("change", updateDays);
      updateDays();