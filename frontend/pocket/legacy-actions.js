function mo(e, t, a) {
  var s, o, i;
  if (e === "ourHome") {
    H("us");
    return;
  }
  if (Ze.includes(e)) {
    H(e);
    return;
  }
  switch (e) {
    case "profileIdentity":
      editProfileIdentity();
      break;
    case "profileCouple":
      openProfileCouple();
      break;
    case "profileAppearance":
      openProfileAppearance();
      break;
    case "profileAnniversaries":
      openProfileAnniversaries();
      break;
    case "profilePhotos":
      openProfilePhotos();
      break;
    case "profileRelationship":
      editRelationship();
      break;
    case "profileResetAvatar":
      resetMyCouplePhoto(a);
      break;
    case "profilePhotoPick":
    case "profilePhotoRemove":
      profileChangeMedia(t, e === "profilePhotoRemove");
      break;
    case "profileData":
      openProfileData();
      break;
    case "profileExport":
      exportProfileRecords(a, t === "personal");
      break;
    case "profileInfo":
      openProfileInfo();
      break;
    case "profileFeedback":
      openProfileFeedback();
      break;
    case "readFeedback":
      readFeedback(t);
      break;
    case "profilePrivacy":
      openProfilePrivacy();
      break;
    case "pushPreferences":
      refreshPushStatus(true);
      openPushPreferences();
      break;
    case "enablePush":
    case "disablePush":
      updatePushPreference(e === "enablePush", a);
      break;
    case "dismissPushOffer":
      try { localStorage.setItem(pushPreference(), "dismiss"); } catch {}
      if (n.tab === "home") us();
      break;
    case "sendEventProposal":
    case "sendEventProposalMessage":
      sendEventProposal(t, e === "sendEventProposalMessage" ? k("#proposal-message")?.value || "" : "", a);
      break;
    case "sendProposal":
    case "sendProposalMessage":
      sendPlaceProposal(t, e === "sendProposalMessage" ? k("#proposal-message")?.value || "" : "", a);
      break;
    case "proposalHistory":
      openProposalHistory();
      break;
    case "proposalDetail":
      openPlaceProposal(t);
      break;
    case "proposalPlace":
    case "planProposal":
      openProposalPlace(t, e === "planProposal");
      break;
    case "acceptProposal":
    case "laterProposal":
    case "cancelProposal":
      respondToProposal(t, {acceptProposal:"accepted", laterProposal:"later", cancelProposal:"cancelled"}[e], a);
      break;
    case "eventDetail":
      openEvent(t);
      break;
    case "retryEvents":
      loadEvents();
      break;
    case "savedSearch":
      gt("saved");
      break;
    case "clearSearch":
      gt(n.searchMode || "");
      break;
    case "searchKeepLink": {
      if (n.returnImport) {
        if (instagramUrl(n.returnImport.url) && analysisBridge()?.remoteAnalysisAvailable?.()) {
          me("", n.returnImport);
          F.querySelector('[data-act="confirmImport"]')?.click();
          break;
        }
        let r = Yt(n.returnImport, "");
        r && (H("saved"), $t(r.entry.place, r.duplicate, !r.entry.place));
      }
      break;
    }
    case "sharedPlans":
      openSharedCalendar();
      break;
    case "notifications":
      openNotifications();
      break;
    case "dateDay":
      openDateDay(t);
      break;
    case "nearbyPlaces":
      openNearbyPlaces();
      break;
    case "nearbyWalks":
      openNearbyPlaces({ walks: true });
      break;
    case "mapLinkImport":
      openMapLinkImport();
      break;
    case "sharedPosts":
      openSavedView("posts");
      break;
    case "sharedMemories":
      openSharedMemories();
      break;
    case "deviceRecords":
      openDeviceRecords();
      break;
    case "proposeDate":
      if (coupleState?.space?.people?.length === 2) editCouplePlan(null, { proposal: true });
      break;
    case "backupMenu":
      E(
        "\uAC1C\uC778 \uAE30\uB85D \uBC31\uC5C5\xB7\uBCF5\uAD6C",
        "<p>\uC774 \uAE30\uAE30\uC758 \uC7A5\uC18C\xB7\uCF54\uC2A4\xB7\uC77C\uAE30\uC640 \uC0AC\uC9C4\uC744 \uD30C\uC77C\uB85C \uC800\uC7A5\uD574\uC694. \uC0AC\uC9C4\uACFC \uC77C\uAE30 \uC6D0\uBB38\uC774 \uB2F4\uAE34 \uC554\uD638\uD654\uB418\uC9C0 \uC54A\uC740 JSON\uC774\uC5D0\uC694. \uBCF8\uC778\uB9CC \uC5F4 \uC218 \uC788\uB294 \uACF3\uC5D0 \uBCF4\uAD00\uD558\uACE0, \uBCF5\uAD6C\uB97C \uD655\uC778\uD55C \uB4A4 \uD544\uC694 \uC5C6\uB294 \uD30C\uC77C\uC740 \uB2E4\uC6B4\uB85C\uB4DC \uD3F4\uB354\uC640 \uD734\uC9C0\uD1B5\uC5D0\uC11C \uC9C0\uC6CC \uC8FC\uC138\uC694.</p>" +
          u("exportPocket", "\uBC31\uC5C5 \uD30C\uC77C \uC800\uC7A5", "primary wide", "lock") +
          '<label class="field gap">\uAE30\uC874 \uBC31\uC5C5 \uAC00\uC838\uC624\uAE30<input id="restore-file" type="file" accept="application/json,.json"></label>' +
          Me,
        "backup",
      );
      break;
    case "exportPocket":
      ((a.disabled = !0),
        Ra(f)
          .then(() =>
            N(
              "\uBC31\uC5C5 \uD30C\uC77C\uC758 \uC800\uC7A5 \uC704\uCE58\uB97C \uD655\uC778\uD574 \uC8FC\uC138\uC694.",
            ),
          )
          .catch((r) => z(r.message))
          .finally(() => (a.disabled = !1)));
      break;
    case "restorePocket": {
      let r = n.restore;
      if (!r) break;
      ((a.disabled = !0),
        Ga(f, r)
          .then(() => {
            ((n.restore = null),
              H("saved"),
              N(
                "\uAE30\uC874 \uAE30\uB85D\uC744 \uC720\uC9C0\uD558\uACE0 \uBC31\uC5C5\uC744 \uD569\uCCE4\uC5B4\uC694.",
              ));
          })
          .catch((l) => z(l.message))
          .finally(() => (a.disabled = !1)));
      break;
    }
    case "repeatDiary": {
      let r = Y(f.diaries, t);
      if (r != null && r.stops.length) {
        let l = U(r.stops[0]),
          c = ft({
            title:
              (_(l == null ? void 0 : l.area) || "\uC6B0\uB9AC \uB3D9\uB124") +
              " \uB2E4\uC2DC \uAC00\uB294 \uB0A0",
            area: (l == null ? void 0 : l.area) || n.area,
            stops: [...r.stops],
          });
        c && (H("plans"), Pe(c));
      }
      break;
    }
    case "cloud":
    case "accountPlaces":
      H("saved");
      break;
    case "cloudDiary":
      openSharedMemories();
      break;
    case "sharedSpace":
      openSavedView("shared");
      break;
    case "sharedMemory": {
      const record = sharedItems("diary").find((item) => item.id === t);
      if (record) openMemory(null, record);
      break;
    }
    case "homePhoto":
      openHomePhoto(Number(t), a);
      break;
    case "chooseProfilePhoto":
      chooseCouplePhoto(Number(t));
      break;
    case "sharedShelf":
      openSavedView("shared");
      break;
    case "savedPersonal":
      openSavedView("personal");
      break;
    case "movePrivate":
      saveAccountPlace(t, true);
      break;
    case "sharePlaceCouple":
      saveSharedPlace(t, null);
      break;
    case "couplePlan":
      openSharedPlanFromDevice(t);
      break;
    case "nativeCard":
      {
        let r = new FileReader();
        ((r.onload = () => {
          var c, p, d;
          let l = String(r.result).split(",")[1];
          window.DanduriNative
            ? window.DanduriNative.saveImage(l)
            : (d =
                (p = (c = window.webkit) == null ? void 0 : c.messageHandlers) == null
                  ? void 0
                  : p.danduri) == null || d.postMessage({ action: "saveImage", data: l });
        }),
          r.readAsDataURL(n.cardBlob));
      }
      break;
    case "imageCard":
      ro();
      break;
    case "sendCard":
      navigator
        .share({ files: [new File([n.cardBlob], "Danduri-course.png", { type: "image/png" })] })
        .catch(() => {});
      break;
    case "metrics":
      (Fa(!dt()), ts());
      break;
    case "alternate":
      {
        let r = n.pick;
        if (!r) break;
        ((n.skip = [...new Set([...(n.skip || []), r.stops.at(-1)])]),
          bt("", { ...r.opts, keepSkip: !0 }),
          Qa());
      }
      break;
    case "featured":
      qs(je.find((r) => r.id === t));
      break;
    case "saveFeatured":
      {
        let r = "featured:" + t;
        (f.saved.includes(r) ? (f.saved = f.saved.filter((l) => l !== r)) : f.saved.push(r),
          Oe() &&
            (q(),
            N(
              f.saved.includes(r)
                ? "\uCD94\uCC9C \uCF54\uC2A4\uB97C \uC800\uC7A5\uD588\uC5B4\uC694."
                : "\uC800\uC7A5\uD55C \uCF54\uC2A4\uC5D0\uC11C \uBE90\uC5B4\uC694.",
            )));
      }
      break;
    case "keepFeatured":
      {
        let r = je.find((c) => c.id === t),
          l = ft(r);
        l && (H("plans"), Pe(l));
      }
      break;
    case "shareFeatured":
      {
        let r = je.find((l) => l.id === t);
        qt(r);
      }
      break;
    case "close":
      Se();
      break;
    case "import":
      me();
      break;
    case "search":
      gt();
      break;
    case "startDateCourse":
      if (!coupleState?.signed) openCoupleLogin();
      else gt("course");
      break;
    case "provider": {
      let r = ((s = k("#place-search")) == null ? void 0 : s.value) || "";
      Je(ns + "/together/lookup.html?q=" + encodeURIComponent(r));
      break;
    }
    case "importSearch": {
      let r = Ye();
      ((n.returnImport = { ...r }), gt("import", r.note));
      break;
    }
    case "backImport": {
      let r = n.returnImport;
      r && me("", r);
      break;
    }
    case "publicSearch":
      requestPublicSearch();
      break;
    case "selectResult": {
      let r = U(t);
      if (!r) break;
      if (n.searchMode === "course") {
        if (/^osm-[nwr]\d+$/.test(r.id) || isPublicPlace(r.id)) openNearbyCourse(r.id);
        else N("검색 결과에서 주소가 확인된 출발 장소를 골라 주세요.");
      } else if (n.searchMode === "import" && n.returnImport) {
        let l = { ...n.returnImport, place: r.id };
        me("", l);
      } else if (isPublicPlace(r.id) && r.area === "outside") ze(r);
      else ($a(n.lastResults?.includes(r) ? n.lastResults : [r], r), ze(r));
      break;
    }
    case "searchMap": {
      $a(n.lastResults || []);
      break;
    }
    case "searchPlace":
      {
        let r = U(t);
        r && (Ee(r.area), (n.pose = { lng: r.lng, lat: r.lat, scale: 2.4 }), Jt(r), q(), ze(r));
      }
      break;
    case "diaryShare":
      {
        let r = Y(f.diaries, t);
        if (!r) break;
        let l =
          _((o = U(r.stops[0])) == null ? void 0 : o.area) + "\uC5D0\uC11C \uB2E4\uB140\uC628 \uCF54\uC2A4";
        E(
          "\uB2E4\uB140\uC628 \uCF54\uC2A4 \uB098\uB204\uAE30",
          '<p class="helperbox">\uB9C1\uD06C\uB97C \uBC1B\uC740 \uB204\uAD6C\uB098 \uC120\uD0DD\uD55C \uC7A5\uC18C\uC640 \uACF5\uAC1C\uC6A9 \uD55C \uC904\uC744 \uBCFC \uC218 \uC788\uC5B4\uC694. \uC77C\uAE30 \uC6D0\uBB38\uACFC \uC0AC\uC9C4\uC740 \uB458\uB9CC\uC758 \uAE30\uB85D\uC73C\uB85C \uB0A8\uC544\uC694.</p>' +
            r.stops
              .map(U)
              .filter(Boolean)
              .map(
                (c) =>
                  '<label class="choice"><input type="checkbox" name="public-stop" value="' +
                  O(c.id) +
                  '">' +
                  h(he(c)) +
                  "</label>",
              )
              .join("") +
            '<label class="field">\uACF5\uC720\uD560 \uCF54\uC2A4 \uC774\uB984<input id="review-title" value="' +
            O(l) +
            '" maxlength="72"></label><label class="field">\uACF5\uAC1C\uC6A9 \uD55C \uC904 <small class="subtle">\uC120\uD0DD</small><input id="review-note" maxlength="240" placeholder="\uB2E4\uC74C \uC0AC\uB78C\uC5D0\uAC8C \uC54C\uB824\uC8FC\uACE0 \uC2F6\uC740 \uC810"></label>' +
            u("reviewShare", "\uACF5\uC720 \uB9C1\uD06C \uB9CC\uB4E4\uAE30", "primary", "link", t) +
            u(
              "publishVisit",
              "\uCF54\uC2A4 \uD53C\uB4DC\uC5D0\uB3C4 \uC62C\uB9AC\uAE30",
              "textlink",
              "book",
              t,
            ),
          "diaryShare",
        );
      }
      break;
    case "reviewShare":
    case "publishVisit":
      {
        let r = Y(f.diaries, t);
        if (!r) break;
        let l = k("#review-title").value.trim() || "\uB458\uC774 \uB2E4\uB140\uC628 \uCF54\uC2A4",
          c = k("#review-note").value.trim(),
          p = [...we.querySelectorAll('[name="public-stop"]:checked')]
            .map((m) => m.value)
            .filter((m) => r.stops.includes(m));
        if (!p.length) {
          N(
            "\uACF5\uAC1C\uD560 \uC7A5\uC18C\uB97C \uD55C \uACF3 \uC774\uC0C1 \uC120\uD0DD\uD574 \uC8FC\uC138\uC694.",
          );
          break;
        }
        if (e === "reviewShare") {
          qt({ title: l, stops: p }, c);
          break;
        }
        let d = p.map(U).filter(Boolean),
          y = (i = d[0]) == null ? void 0 : i.area;
        if (!y) break;
        let b = {
          title: l,
          area: _(y),
          cover: G[y].cover,
          category: "\uB3D9\uB124 \uC0B0\uCC45",
          publicTip: c,
          stops: d.map((m) => ({ name: m.name, minutes: 0, cost: -1, indoor: m.group !== "walk" })),
        };
        Je(se + "/#route-draft=" + encodeURIComponent(JSON.stringify(b)));
      }
      break;
    case "areas":
      E(
        "\uC5B4\uB290 \uB3D9\uB124\uB85C \uAC08\uAE4C\uC694?",
        '<div class="choice-list">' +
          Object.entries(G)
            .map(
              ([r, l]) =>
                '<button data-act="area" data-id="' +
                r +
                '" class="choice' +
                zs(r) +
                '">' +
                S("pin", 18) +
                "<strong>" +
                h(l.name) +
                "</strong><small>" +
                h(l.district) +
                "</small></button>",
            )
            .join("") +
          "</div>",
        "areas",
      );
      break;
    case "area":
      (Ee(t), Se(), q());
      break;
    case "filter":
      ((n.filter = t), (n.selected = ""));
      {
        let r = Ve().filter((l) => l.area === n.area && ds(l, t));
        if (t === "all" || !r.length) n.pose = null;
        else {
          let l = r.reduce((d, y) => [d[0] + y.lng / r.length, d[1] + y.lat / r.length], [0, 0]),
            c = Math.max(...r.map((d) => (Math.abs(d.lng - l[0]) * 88200) / 125)),
            p = Math.max(...r.map((d) => (Math.abs(d.lat - l[1]) * 111200) / 85));
          n.pose = { lng: l[0], lat: l[1], scale: Math.max(1.8, c, p) };
        }
      }
      q();
      break;
    case "detail":
      {
        let r = U(t);
        r && (Jt(r), ze(r));
      }
      break;
    case "save":
      uo(t);
      break;
    case "plus":
      n.map.zoom(0.72);
      break;
    case "minus":
      n.map.zoom(1.4);
      break;
    case "rplus":
      n.routeMap.zoom(0.72);
      break;
    case "rminus":
      n.routeMap.zoom(1.4);
      break;
    case "recenter":
      ((n.pose = null), q());
      break;
    case "nearbyCourse":
      openNearbyCourse(t);
      break;
    case "previewNearby":
      previewNearbyCourse(t);
      break;
    case "recommend":
      bt(t);
      break;
    case "pref":
      k("#rec-text").value = t;
      break;
    case "generate":
      Qa();
      break;
    case "adjust":
      bt("", n.pick.opts);
      break;
    case "keepCourse":
      {
        let r = ft(n.pick);
        r && (H("plans"), Pe(r), N("\uC6B0\uB9AC \uCF54\uC2A4\uC5D0 \uB2F4\uC558\uC5B4\uC694."));
      }
      break;
    case "plan":
      {
        let r = Y(f.plans, t);
        r && Pe(r);
      }
      break;
    case "editPlan":
      Xa(t);
      break;
    case "moveUp":
    case "popStop":
      {
        let r = n.editPlan;
        r.title = k("#plan-title").value;
        let l = r.stops.indexOf(t);
        (e === "moveUp" && l > 0 && ([r.stops[l], r.stops[l - 1]] = [r.stops[l - 1], r.stops[l]]),
          e === "popStop" && r.stops.length > 1 && r.stops.splice(l, 1),
          Xa(r.id, r));
      }
      break;
    case "applyPlan":
      {
        let r = n.editPlan,
          l = k("#plan-title").value.trim();
        if (!l) {
          z("\uC774\uB984\uC744 \uC785\uB825\uD574 \uC8FC\uC138\uC694.");
          break;
        }
        let c = Y(f.plans, r.id);
        if (!c) break;
        (Object.assign(c, r, { title: l }), Oe() && (q(), Pe(c)));
      }
      break;
    case "routeMap":
      yt(Y(f.plans, t));
      break;
    case "sharePlan":
      qt(Y(f.plans, t));
      break;
    case "copyShare":
      fs();
      break;
    case "systemShare":
      po();
      break;
    case "copyShared":
      {
        let r = n.shared;
        if (!r) break;
        let l = r.stops.map((p) => {
            vt(p);
            let d = U(p.id);
            if (!p.custom || (d && p.name === d.name && Q(p, d) < 12)) return p.id;
            let y = { ...p, id: d ? "pin-" + De() : p.id };
            return (f.pins.push(y), y.id);
          }),
          c = ft({ title: r.title, area: r.stops[0].area, stops: l, publicNote: r.publicNote });
        c && (H("plans"), Pe(c), N("\uB0B4 \uCF54\uC2A4\uC5D0 \uB2F4\uC558\uC5B4\uC694."));
      }
      break;
    case "chooseImportImage":
      k("#import-screenshot")?.click();
      break;
    case "openCoupleLogin":
      openCoupleLogin();
      break;
    case "accountSettings":
      openAccountManagement();
      break;
    case "coupleRefresh":
      refreshCouple();
      break;
    case "couplePartner":
      openCouplePartner();
      break;
    case "coupleNewPlan":
      if (pairReady()) editCouplePlan(null, t ? { date: t } : undefined);
      break;
    case "coupleCalendarDay":
      coupleDay = coupleDay === t ? "" : t;
      openSharedCalendar();
      we.querySelector('[data-act="coupleCalendarDay"][data-id="' + CSS.escape(t) + '"]')?.focus({ preventScroll: true });
      break;
    case "couplePlace":
      openSharedPlace(t);
      break;
    case "openSharedPost":
      openSharedPost(t);
      break;
    case "resumeSharedPost":
      resumeSharedPost(t);
      break;
    case "refreshSharedPosts":
      refreshSharedPosts(true);
      break;
    case "coupleSavePlace":
      saveSharedPlace(t);
      break;
    case "sharePersonal":
      recommendSavedPlace(t);
      break;
    case "planFromPlace":
      pickPlanForPlace(U(t));
      break;
    case "coupleMonth":
      changeSharedMonth(Number(t));
      break;
    case "pasteImportLink":
      pasteImportLink();
      break;
    case "iphoneHelp":
      openIphoneHelp();
      break;
    case "analyzeCaption":
      requestImportAnalysis();
      break;
    case "analyzeCaptionWithAI":
      requestImportAnalysis("", true);
      break;
    case "pasteCaption":
      pasteImportCaption();
      break;
    case "postMatch": {
      const draft = Ye();
      draft.place = "";
      draft.placeIds = draft.placeIds.includes(t)
        ? draft.placeIds.filter((id) => id !== t)
        : [...draft.placeIds, t];
      qe();
      document
        .querySelectorAll(".remote-choice")
        .forEach((button) =>
          button.setAttribute("aria-pressed", String(draft.placeIds.includes(button.dataset.id))),
        );
      break;
    }
    case "match":
      ((n.autoPlace = ""),
        (n.importing.place = t),
        qe(),
        document
          .querySelectorAll(".remote-choice")
          .forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.id === t))));
      break;
    case "keepLink":
    case "confirmImport":
      {
        let r = Ye();
        if (e === "confirmImport" && !r.place) {
          z("\uC5F0\uACB0\uD560 \uC7A5\uC18C\uB97C \uC120\uD0DD\uD574 \uC8FC\uC138\uC694.");
          break;
        }
        let l = Yt(r, e === "keepLink" ? "" : r.place);
        l && (H("saved"), $t(l.entry.place, l.duplicate, !l.entry.place));
      }
      break;
    case "previousImport": {
      let r = ra()[Number(t)];
      r && me("", r);
      break;
    }
    case "forgetImport":
      forgetImport(Number(t));
      break;
    case "editImport":
      me("", Y(f.imports, t));
      break;
    case "customPin":
      ao();
      break;
    case "positionPin":
      {
        let r = k("#pin-name").value.trim(),
          l = k("#pin-area").value,
          c = k("#pin-group").value;
        if (!r) {
          z("\uAC00\uAC8C \uC774\uB984\uC744 \uC785\uB825\uD574 \uC8FC\uC138\uC694.");
          break;
        }
        (Ee(l), H("map"), (n.pin = { name: r, area: l, group: c }), q());
      }
      break;
    case "cancelPin":
      ((n.pin = null), q(), me("", n.importing));
      break;
    case "retryPin":
      Se();
      break;
    case "commitPin":
      {
        let r = n.pin;
        if (!r) break;
        let l = Ve().find((p) => p.name === r.name && Q(p, r) < 45),
          c = l || { ...r, id: "pin-" + De(), custom: !0 };
        (l || f.pins.unshift(c),
          Yt(n.importing, c.id) &&
            ((n.pin = null),
            H("saved"),
            N("\uC9C1\uC811 \uCC0D\uC740 \uD540\uC744 \uB2F4\uC558\uC5B4\uC694.")));
      }
      break;
    case "write":
      es(t);
      break;
    case "editDiary":
      es("", Y(f.diaries, t));
      break;
    case "diaryDraft":
      io();
      break;
    case "saveDiary":
      no();
      break;
    case "entry":
      lo(Y(f.diaries, t));
      break;
    case "removePhoto":
      ((n.upload = null), (n.clearPhoto = !0), (k("#d-photo").value = ""), (k("#d-preview").innerHTML = ""));
      break;
    case "dropPlan":
    case "deleteDiary":
    case "removeLink":
      ho(e, t);
      break;
    case "confirmDelete":
      {
        let [r, l] = t.split("|"),
          c = Y(f[r], l);
        ((f[r] = f[r].filter((p) => p.id !== l)),
          Oe() &&
            (r === "diaries" && c != null && c.photo && ve("delete", c.photo).catch(() => {}),
            Se(),
            q(),
            N("\uC0AD\uC81C\uD588\uC5B4\uC694.")));
      }
      break;
    case "credits":
      ts();
      break;
    case "legacy":
      co(t);
      break;
  }
}
document.addEventListener("click", (e) => {
  let t = e.target.closest("a[data-ext]");
  if (t) {
    (e.preventDefault(), Je(t.getAttribute("href")));
    return;
  }
  let a = e.target.closest("[data-place]");
  if (a) {
    let o = U(a.dataset.place);
    o && (F.open || (Jt(o), (n.map.active = o.id), n.map.paint()), ze(o));
    return;
  }
  let s = e.target.closest("[data-act]");
  s && mo(s.dataset.act, s.dataset.id || "", s);
});
we.addEventListener("input", (e) => {
  if (e.target.id === "ig-note" || e.target.id === "ig-url") {
    importRequestId++;
    n.importing.placeIds = [];
    if (e.target.id === "ig-url" && instagramUrl(n.importing.url) !== instagramUrl(e.target.value))
      n.importing.sharedPost = false;
    const result = k("#import-analysis");
    if (result) result.textContent = "";
  }
  (e.target.id === "place-search" &&
    (k("#public-search-results")?.replaceChildren(),
    clearTimeout(n.searchTimer),
    (n.searchTimer = setTimeout(() => aa(e.target.value), 130))),
    e.target.id === "ig-note" &&
      ((n.importing.place = ""),
      Ye(),
      clearTimeout(n.matchTimer),
      (n.matchTimer = setTimeout(() => {
        k("#ig-note") && qe();
      }, 180))),
    e.target.id === "ig-url" && ((n.importing.place = ""), qe()));
});
we.addEventListener("change", (e) => {
  var t;
  if (e.target.id === "import-screenshot") {
    analyzeImportImage(e.target);
    return;
  }
  if (e.target.id === "restore-file") {
    let a = e.target.files[0];
    if (!a) return;
    if (a.size > 32 * 1024 * 1024) {
      z("32MB \uC774\uD558\uC758 \uBC31\uC5C5 \uD30C\uC77C\uC744 \uC120\uD0DD\uD574 \uC8FC\uC138\uC694.");
      return;
    }
    (a.text
      ? a.text()
      : new Promise((s, o) => {
          let i = new FileReader();
          ((i.onload = () => s(i.result)),
            (i.onerror = () => o(Error("\uD30C\uC77C \uC77D\uAE30 \uC2E4\uD328"))),
            i.readAsText(a));
        })
    )
      .then((s) => {
        ((n.restore = Ft(JSON.parse(s))),
          E(
            "\uC774 \uAE30\uAE30\uC5D0 \uBCF5\uAD6C",
            "<p>\uC9C0\uAE08 \uC788\uB294 \uC77C\uAE30\uC640 \uC0AC\uC9C4\uC740 \uC720\uC9C0\uD558\uACE0 \uC5C6\uB294 \uD56D\uBAA9\uB9CC \uCD94\uAC00\uD574\uC694. \uACC4\uC815\uC774\uB098 \uC5F0\uC778\uC5D0\uAC8C \uC804\uC1A1\uB418\uC9C0 \uC54A\uC544\uC694.</p>" +
              u("restorePocket", "\uAE30\uC874 \uAE30\uB85D\uC5D0 \uD569\uCE58\uAE30", "primary wide") +
              Me,
            "backup",
          ));
      })
      .catch(() =>
        z(
          "\uB2E8\uB458\uC774 \uAC1C\uC778 \uBC31\uC5C5 JSON \uD30C\uC77C\uC778\uC9C0 \uD655\uC778\uD574 \uC8FC\uC138\uC694.",
        ),
      );
  }
  if (
    (e.target.id === "rec-area" &&
      bt("", { area: e.target.value, text: k("#rec-text").value, count: Number(k("#rec-count").value) }),
    e.target.id === "d-plan" &&
      ms(e.target.value, ((t = Y(f.plans, e.target.value)) == null ? void 0 : t.stops) || []),
    e.target.id === "d-photo" && e.target.files[0])
  ) {
    n.upload = e.target.files[0];
    let a = URL.createObjectURL(n.upload);
    (We.push(a),
      (k("#d-preview").innerHTML =
        '<img class="record-image" alt="\uC120\uD0DD\uD55C \uC0AC\uC9C4 \uBBF8\uB9AC\uBCF4\uAE30" src="' +
        O(a) +
        '">' +
        u("removePhoto", "\uC0AC\uC9C4 \uBE7C\uAE30", "textlink", "x")));
  }
});
F.addEventListener("close", () => {
  var e;
  F.open || ((e = n.routeMap) == null || e.destroy(), (n.routeMap = null));
});
F.addEventListener("click", (e) => {
  if (e.target === F) {
    let t = F.getBoundingClientRect();
    (e.clientY < t.top || e.clientX < t.left || e.clientX > t.right) && Se();
  }
});
