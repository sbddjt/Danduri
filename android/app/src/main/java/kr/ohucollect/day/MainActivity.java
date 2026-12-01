package kr.ohucollect.day;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.DatePickerDialog;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.provider.CalendarContract;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

public final class MainActivity extends Activity {
  private static final String SITE = "https://ohu-collect-seoul.pithyemu2.chatgpt.site";
  private static final int INK = 0xff292c26, RED = 0xff9b3d65, PAPER = 0xfffffcf7;
  private static final Pattern SHARED =
      Pattern.compile(Pattern.quote(SITE) + "/c/([A-Za-z0-9-]{1,64})(?![A-Za-z0-9-])");
  private final ExecutorService network = Executors.newSingleThreadExecutor();
  private final JSONArray builtIns = new JSONArray();
  private SharedPreferences store;
  private LinearLayout content, root;
  private JSONObject current;
  private boolean itinerary;
  private String tab = "discover";
  private String district = "";
  private String activity = "";
  private JSONObject placeGuide = new JSONObject();
  private final String[] districtOptions = {"모든 동네", "북촌", "망원", "삼청", "서촌", "성수", "연남"};
  private final String[] activityOptions = {"모든 활동", "산책", "카페", "전시", "먹거리", "책·소품", "실내"};

  @Override
  public void onCreate(Bundle state) {
    super.onCreate(state);
    store = getSharedPreferences("ohu-routes-v1", MODE_PRIVATE);
    try (InputStream input = getAssets().open("courses.json")) {
      JSONArray rows = new JSONArray(read(input));
      for (int i = 0; i < rows.length(); i++) builtIns.put(rows.getJSONObject(i));
    } catch (Exception e) {
      toast("예시 코스를 불러오지 못했어요.");
    }
    try (InputStream input = getAssets().open("places.json")) {
      placeGuide = new JSONObject(read(input));
    } catch (Exception ignored) {}
    if (state != null) {
      tab = state.getString("tab", "discover");
      district = state.getString("district", "");
      activity = state.getString("activity", "");
    }
    String requested=getIntent().getStringExtra("section");
    if(state==null && ("plans".equals(requested)||"diary".equals(requested)))tab=requested;
    home();
    if (android.os.Build.VERSION.SDK_INT >= 33) {
      getOnBackInvokedDispatcher()
          .registerOnBackInvokedCallback(
              android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,
              () -> {
                if (current != null) home();
                else if (!"discover".equals(tab)) {
                  tab = "discover";
                  home();
                } else finish();
              });
    }
    if (state != null && state.containsKey("current")) {
      try {
        detail(new JSONObject(state.getString("current")), state.getBoolean("itinerary"));
      } catch (JSONException ignored) {
        home();
      }
    } else {
      incoming(getIntent());
    }
  }

  @Override
  protected void onSaveInstanceState(Bundle b) {
    super.onSaveInstanceState(b);
    b.putString("tab", tab);
    b.putString("district", district);
    b.putString("activity", activity);
    if (current != null) {
      b.putString("current", current.toString());
      b.putBoolean("itinerary", itinerary);
    }
  }

  @Override
  protected void onNewIntent(Intent intent) {
    super.onNewIntent(intent);
    setIntent(intent);
    incoming(intent);
  }

  @Override
  protected void onDestroy() {
    network.shutdownNow();
    super.onDestroy();
  }

  @Override
  public void onBackPressed() {
    if (current != null) home();
    else if (!tab.equals("discover")) {
      tab = "discover";
      home();
    } else super.onBackPressed();
  }

  private void incoming(Intent intent) {
    if (intent != null && Intent.ACTION_SEND.equals(intent.getAction()))
      importText(intent.getStringExtra(Intent.EXTRA_TEXT));
  }

  private String read(InputStream in) throws Exception {
    ByteArrayOutputStream out = new ByteArrayOutputStream();
    byte[] buffer = new byte[4096];
    int count;
    while ((count = in.read(buffer)) != -1) {
      if (out.size() + count > 240000) throw new IllegalArgumentException();
      out.write(buffer, 0, count);
    }
    return out.toString("UTF-8");
  }

  private int dp(int n) {
    return Math.round(getResources().getDisplayMetrics().density * n);
  }

  private void toast(String s) {
    Toast.makeText(this, s, Toast.LENGTH_SHORT).show();
  }

  private void write(JSONObject o, String key, Object value) {
    try {
      o.put(key, value);
    } catch (JSONException e) {
      throw new IllegalArgumentException(e);
    }
  }

  private JSONArray stored() {
    try {
      return new JSONArray(store.getString("records", "[]"));
    } catch (JSONException e) {
      return new JSONArray();
    }
  }

  private JSONArray stops(JSONObject c) {
    JSONArray s = c.optJSONArray("stops");
    return s == null ? new JSONArray() : s;
  }

  private GradientDrawable background(int color, int r) {
    GradientDrawable g = new GradientDrawable();
    g.setColor(color);
    g.setCornerRadius(dp(r));
    return g;
  }

  private TextView text(LinearLayout parent, String value, int size, boolean bold) {
    TextView t = new TextView(this);
    t.setText(value);
    t.setTextSize(size);
    t.setTextColor(INK);
    if (bold) t.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
    t.setPadding(0, dp(4), 0, dp(5));
    parent.addView(t);
    return t;
  }

  private Button button(LinearLayout parent, String value, boolean primary, Runnable action) {
    Button b = new Button(this);
    b.setAllCaps(false);
    b.setText(value);
    b.setTextSize(15);
    b.setTextColor(primary ? Color.WHITE : INK);
    b.setBackground(background(primary ? RED : 0xffeeeee8, 12));
    b.setOnClickListener(v -> action.run());
    LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, dp(48));
    p.setMargins(0, dp(5), 0, dp(3));
    parent.addView(b, p);
    return b;
  }

  private void layout() {
    root = new LinearLayout(this);
    root.setOrientation(1);
    root.setBackgroundColor(PAPER);
    root.setOnApplyWindowInsetsListener(
        (v, x) -> {
          v.setPadding(
              x.getSystemWindowInsetLeft(),
              x.getSystemWindowInsetTop(),
              x.getSystemWindowInsetRight(),
              x.getSystemWindowInsetBottom());
          return x;
        });
    getWindow()
        .getDecorView()
        .setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
    setContentView(root);
    TextView brand = text(root, "단둘이", 24, true);
    brand.setText("‹  단둘이 지도");
    brand.setOnClickListener(v -> finish());
    brand.setPadding(dp(20), dp(12), dp(20), dp(10));
    ScrollView sc = new ScrollView(this);
    root.addView(sc, new LinearLayout.LayoutParams(-1, 0, 1));
    content = new LinearLayout(this);
    content.setOrientation(1);
    content.setPadding(dp(20), dp(4), dp(20), dp(24));
    sc.addView(content);
    LinearLayout nav = new LinearLayout(this);
    nav.setBackgroundColor(Color.WHITE);
    root.addView(nav);
    String[][] names = {{"discover", "코스 발견"}, {"plans", "내 일정"}, {"diary", "다이어리"}};
    for (String[] item : names) {
      TextView v = new TextView(this);
      v.setText(item[1]);
      v.setTextSize(15);
      v.setGravity(Gravity.CENTER);
      v.setTextColor(tab.equals(item[0]) ? RED : INK);
      v.setOnClickListener(
          ignored -> {
            tab = item[0];
            home();
          });
      nav.addView(v, new LinearLayout.LayoutParams(0, dp(55), 1));
    }
  }

  private void cover(LinearLayout parent, JSONObject c, int height) {
    String name = c.optString("cover");
    if (!name.matches("bukchon|yeonnam|seongsu|mangwon|books|gallery")) name = "bukchon";
    try (InputStream s = getAssets().open("media/" + name + ".jpg")) {
      ImageView im = new ImageView(this);
      im.setImageBitmap(BitmapFactory.decodeStream(s));
      im.setScaleType(ImageView.ScaleType.CENTER_CROP);
      im.setContentDescription(c.optString("area") + " 테마 표지");
      im.setBackground(background(PAPER, 14));
      im.setClipToOutline(true);
      parent.addView(im, new LinearLayout.LayoutParams(-1, dp(height)));
    } catch (Exception ignored) {
    }
  }

  private void home() {
    current = null;
    layout();
    boolean discover = "discover".equals(tab);
    text(
        content, discover ? "어디에서, 뭐 하고 놀까요?" : ("plans".equals(tab) ? "내 일정" : "나의 다이어리"), 27, true);
    if (discover) {
      LinearLayout filters = new LinearLayout(this);
      content.addView(filters);
      filterButton(filters, district.isEmpty() ? "모든 동네" : district, true);
      filterButton(filters, activity.isEmpty() ? "모든 활동" : activity, false);
      textLink(content, "공유받은 코스 가져오기", this::askImport);
      textLink(content, "멤버 후기와 최신 코스 보기", () -> external(SITE));
      if (!store.getStringSet("hidden", java.util.Collections.emptySet()).isEmpty())
        button(
            content,
            "작성자 숨김 해제",
            false,
            () -> {
              store.edit().remove("hidden").apply();
              home();
            });
    }
    JSONArray data = discover ? builtIns : stored();
    int count = 0;
    for (int i = 0; i < data.length(); i++) {
      JSONObject c = data.optJSONObject(i);
      if (c == null || !discover && !tab.equals(c.optString("stage"))) continue;
      if (discover && (!district.isEmpty() && !c.optString("area").contains(district) ||
          !activity.isEmpty() && !hasActivity(c,activity))) continue;
      count++;
      LinearLayout card = new LinearLayout(this);
      card.setOrientation(1);
      card.setPadding(0, dp(14), 0, dp(12));
      content.addView(card);
      cover(card, c, discover ? 146 : 96);
      text(
              card,
              c.optString("area") + "  ·  " + (discover ? (c.optJSONObject("sourceArticle") != null ? "시민기자 방문기" : "편집실 추천") : c.optString("day")),
              13,
              false)
          .setTextColor(RED);
      text(card, c.optString("title"), 20, true);
      card.setFocusable(true);
      card.setOnClickListener(v -> detail(c, !discover));
      card.setContentDescription(c.optString("title") + " 열기");
    }
    if (count == 0) {
      text(content, discover ? "이 조건으로 공개된 기본 코스가 아직 없어요." : "코스 발견에서 마음에 드는 하루를 담아보세요.", 16, false);
      if (discover) button(content, "조건 지우기", false, () -> { district = ""; activity = ""; home(); });
    }
  }

  private boolean hasActivity(JSONObject c, String label) {
    JSONArray values = c.optJSONArray("activities");
    if (values == null) return false;
    for (int i = 0; i < values.length(); i++) if (label.equals(values.optString(i))) return true;
    return false;
  }

  private void filterButton(LinearLayout row, String label, boolean area) {
    Button control = new Button(this);
    control.setAllCaps(false);
    control.setText(label + "  ▾");
    control.setTextColor(INK);
    control.setBackground(background(0xffeaf0e8, 12));
    LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(0, dp(46), 1);
    params.setMargins(0, dp(9), dp(5), dp(6));
    row.addView(control, params);
    control.setOnClickListener(v -> {
      String[] options = area ? districtOptions : activityOptions;
      new AlertDialog.Builder(this).setTitle(area ? "가고 싶은 동네" : "하고 싶은 활동")
          .setItems(options, (dialog, i) -> {
            String selection = i == 0 ? "" : options[i];
            if (area) district = selection; else activity = selection;
            home();
          }).show();
    });
  }

  private void textLink(LinearLayout parent, String title, Runnable action) {
    TextView link = text(parent, title, 15, true);
    link.setTextColor(RED);
    link.setMinHeight(dp(44));
    link.setGravity(Gravity.CENTER_VERTICAL);
    link.setFocusable(true);
    link.setOnClickListener(v -> action.run());
  }

  private void guideLink(LinearLayout parent, JSONObject info, String key) {
    if (info == null) return;
    JSONObject link = info.optJSONObject(key);
    if (link == null || !link.optString("url").startsWith("https://")) return;
    textLink(parent, link.optString("label"), () -> external(link.optString("url")));
  }

  private void askImport() {
    EditText field = new EditText(this);
    field.setSingleLine();
    field.setHint("단둘이 코스 링크");
    new AlertDialog.Builder(this)
        .setTitle("공유받은 코스")
        .setView(field)
        .setNegativeButton("취소", null)
        .setPositiveButton("가져오기", (d, w) -> importText(field.getText().toString()))
        .show();
  }

  private void importText(String text) {
    Matcher match = SHARED.matcher(text == null ? "" : text);
    if (!match.find()) {
      toast("단둘이에서 복사한 코스 링크를 넣어주세요.");
      return;
    }
    String id = match.group(1);
    for (int i = 0; i < builtIns.length(); i++) {
      JSONObject c = builtIns.optJSONObject(i);
      if (id.equals(c.optString("id"))) {
        tab = "discover";
        detail(c, false);
        return;
      }
    }
    toast("공유 코스를 가져오는 중이에요.");
    network.execute(
        () -> {
          HttpURLConnection conn = null;
          try {
            conn =
                (HttpURLConnection)
                    new URL(SITE + "/api/courses?id=" + Uri.encode(id)).openConnection();
            conn.setConnectTimeout(9000);
            conn.setReadTimeout(9000);
            conn.setInstanceFollowRedirects(false);
            if (conn.getResponseCode() != 200) throw new IllegalStateException();
            try (InputStream in = conn.getInputStream()) {
              JSONObject c = new JSONObject(read(in)).getJSONObject("course");
              if (store
                  .getStringSet("hidden", java.util.Collections.emptySet())
                  .contains(c.optString("creator"))) {
                runOnUiThread(() -> toast("이 기기에서 숨긴 작성자의 코스예요."));
                return;
              }
              runOnUiThread(
                  () -> {
                    if (!isDestroyed()) {
                      tab = "discover";
                      detail(c, false);
                    }
                  });
            }
          } catch (Exception e) {
            runOnUiThread(
                () -> {
                  if (!isDestroyed() && !isFinishing())
                    new AlertDialog.Builder(this)
                        .setTitle("앱에서 코스를 가져오지 못했어요")
                        .setMessage("연결이나 공유 상태를 확인해주세요. 원본 링크를 브라우저에서 열 수도 있어요.")
                        .setNegativeButton("닫기", null)
                        .setPositiveButton(
                            "원본 링크 열기", (dialog, which) -> external(SITE + "/c/" + Uri.encode(id)))
                        .show();
                });
          } finally {
            if (conn != null) conn.disconnect();
          }
        });
  }

  private void detail(JSONObject c, boolean own) {
    current = c;
    itinerary = own;
    layout();
    button(content, "목록으로", false, this::home);
    cover(content, c, 168);
    text(content, c.optString("area"), 14, false).setTextColor(RED);
    text(content, c.optString("title"), 25, true);
    if (!own) {
      text(content, c.optString("summary"), 15, false);
      JSONObject story = c.optJSONObject("sourceArticle");
      if (story != null) {
        text(content, story.optString("author") + " · 시민기자 방문기 · " + story.optString("date"), 14, false);
        textLink(content, "방문기 원문과 사진 읽기", () -> external(story.optString("url")));
      }
      if(c.optString("id").matches("[A-Za-z0-9-]{1,64}"))
        textLink(content, "이 코스의 회원 후기 보기", () -> external(SITE + "/c/" + Uri.encode(c.optString("id")) + "#reviews"));
    }
    if (own) button(content, "방문 날짜  " + c.optString("day"), false, () -> chooseDate(c));
    JSONArray list = stops(c);
    for (int i = 0; i < list.length(); i++) {
      JSONObject s = list.optJSONObject(i);
      if (s == null) continue;
      String name = s.optString("name");
      if (own) {
        CheckBox b = new CheckBox(this);
        b.setText(name);
        b.setTextSize(18);
        b.setChecked(s.optBoolean("visited"));
        b.setOnCheckedChangeListener(
            (v, on) -> {
              write(s, "visited", on);
              persist(c);
            });
        content.addView(b);
      } else text(content, (i + 1) + ". " + name, 18, true);
      String price =
          s.optInt("cost", -1) < 0
              ? "비용 미정"
              : String.format(java.util.Locale.KOREA, "%,d원", s.optInt("cost"));
      String time = s.optInt("minutes") > 0 ? "예상 " + s.optInt("minutes") + "분" : "체류 시간 미정";
      text(content, time + " · " + price, 14, false);
      JSONObject guide = placeGuide.optJSONObject(name);
      if (guide != null) {
        if (guide.has("address")) text(content, guide.optString("address"), 15, true);
        text(content, guide.optString("access"), 15, false);
        if (guide.has("checked")) text(content, guide.optString("checked") + " 정보 확인", 13, false);
        guideLink(content, guide, "booking");
        guideLink(content, guide, "source");
        JSONObject article = guide.optJSONObject("story");
        if (article != null) textLink(content, article.optString("author") + "의 방문기 · " + article.optString("date"), () -> external(article.optString("url")));
      }
      textLink(content, "지도에서 보기", () -> external("https://map.naver.com/p/search/" + Uri.encode(name)));

    }
    if (!own) {
      button(content, "내 일정에 담기", true, () -> selectStops(c));
      button(content, "코스 링크 공유", false, () -> share(c));
      if (c.optString("creator").matches("[0-9a-f]{64}")) {
        button(
            content,
            "코스 신고",
            false,
            () -> external(SITE + "/support?course=" + Uri.encode(c.optString("id"))));
        button(
            content,
            "이 작성자 숨기기",
            false,
            () -> {
              java.util.Set<String> hidden =
                  new java.util.HashSet<>(
                      store.getStringSet("hidden", java.util.Collections.emptySet()));
              hidden.add(c.optString("creator"));
              store.edit().putStringSet("hidden", hidden).apply();
              home();
            });
      }
      return;
    }
    button(
        content,
        "들른 장소 추가",
        false,
        () -> {
          if (stops(c).length() >= 15) {
            toast("장소는 15곳까지 담을 수 있어요.");
            return;
          }
          EditText place = new EditText(this);
          place.setHint("장소 이름");
          place.setSingleLine();
          place.setFilters(
              new android.text.InputFilter[] {new android.text.InputFilter.LengthFilter(75)});
          new AlertDialog.Builder(this)
              .setTitle("장소 추가")
              .setView(place)
              .setNegativeButton("취소", null)
              .setPositiveButton(
                  "추가",
                  (v, w) -> {
                    String name = place.getText().toString().trim();
                    if (name.isEmpty()) return;
                    JSONObject s = new JSONObject();
                    write(s, "name", name);
                    write(s, "minutes", 30);
                    write(s, "cost", -1);
                    write(s, "indoor", false);
                    write(s, "visited", true);
                    stops(c).put(s);
                    persist(c);
                    detail(c, true);
                  })
              .show();
        });
    button(content, "휴대폰 캘린더에 추가", false, () -> calendar(c));
    if ("diary".equals(c.optString("stage"))) {
      text(content, "나만의 한 줄", 17, true);
      text(content, c.optString("memo", ""), 16, false);
      button(content, "기록 수정", false, () -> diary(c));
      button(content, "내 코스 공유 준비", true, () -> exportDraft(c));
    } else button(content, "다녀온 하루 기록하기", true, () -> diary(c));
    button(
        content,
        "이 기록 삭제",
        false,
        () ->
            new AlertDialog.Builder(this)
                .setMessage("이 기기에 보관한 기록을 삭제할까요?")
                .setNegativeButton("취소", null)
                .setPositiveButton(
                    "삭제",
                    (dialog, which) -> {
                      saveCollection(c, true);
                      home();
                    })
                .show());
  }

  private void selectStops(JSONObject c) {
    JSONArray list = stops(c);
    String[] names = new String[list.length()];
    boolean[] keep = new boolean[names.length];
    for (int i = 0; i < names.length; i++) {
      names[i] = list.optJSONObject(i).optString("name");
      keep[i] = true;
    }
    new AlertDialog.Builder(this)
        .setTitle("일정에 담을 장소")
        .setMultiChoiceItems(names, keep, (d, i, on) -> keep[i] = on)
        .setNegativeButton("취소", null)
        .setPositiveButton(
            "담기",
            (d, w) -> {
              try {
                JSONArray chosen = new JSONArray();
                for (int i = 0; i < keep.length; i++)
                  if (keep[i]) chosen.put(new JSONObject(list.getJSONObject(i).toString()));
                if (chosen.length() == 0) {
                  toast("한 곳 이상 선택해 주세요.");
                  return;
                }
                JSONObject copy = new JSONObject(c.toString());
                write(copy, "stops", chosen);
                write(copy, "localId", java.util.UUID.randomUUID().toString());
                write(copy, "day", LocalDate.now().toString());
                write(copy, "stage", "plans");
                persist(copy);
                tab = "plans";
                detail(copy, true);
              } catch (JSONException e) {
                toast("일정을 담지 못했어요.");
              }
            })
        .show();
  }

  private void persist(JSONObject c) {
    saveCollection(c, false);
  }

  private void saveCollection(JSONObject c, boolean remove) {
    JSONArray old = stored(), next = new JSONArray();
    if (!remove) next.put(c);
    for (int i = 0; i < old.length(); i++) {
      JSONObject e = old.optJSONObject(i);
      if (e != null && !e.optString("localId").equals(c.optString("localId"))) next.put(e);
    }
    store.edit().putString("records", next.toString()).apply();
  }

  private void chooseDate(JSONObject c) {
    LocalDate d = LocalDate.parse(c.optString("day"));
    new DatePickerDialog(
            this,
            (v, y, m, day) -> {
              write(c, "day", LocalDate.of(y, m + 1, day).toString());
              persist(c);
              detail(c, true);
            },
            d.getYear(),
            d.getMonthValue() - 1,
            d.getDayOfMonth())
        .show();
  }

  private void diary(JSONObject c) {
    EditText note = new EditText(this);
    note.setMinLines(3);
    note.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE);
    note.setHint("기억하고 싶은 한 줄");
    note.setText(c.optString("memo"));
    note.setFilters(
        new android.text.InputFilter[] {new android.text.InputFilter.LengthFilter(1500)});
    new AlertDialog.Builder(this)
        .setTitle("나만의 다이어리")
        .setView(note)
        .setNegativeButton("취소", null)
        .setPositiveButton(
            "저장",
            (d, w) -> {
              write(c, "stage", "diary");
              write(c, "memo", note.getText().toString());
              persist(c);
              tab = "diary";
              detail(c, true);
            })
        .show();
  }

  private void exportDraft(JSONObject c) {
    JSONObject draft = new JSONObject();
    for (String k : new String[] {"title", "area", "cover", "category"})
      write(draft, k, c.optString(k));
    write(draft, "parent", c.optString("id"));
    JSONArray src = stops(c), out = new JSONArray();
    boolean some = false;
    for (int i = 0; i < src.length(); i++) some |= src.optJSONObject(i).optBoolean("visited");
    StringBuilder names = new StringBuilder();
    for (int i = 0; i < src.length(); i++) {
      JSONObject s = src.optJSONObject(i);
      if (some && !s.optBoolean("visited")) continue;
      JSONObject v = new JSONObject();
      for (String k : new String[] {"name", "minutes", "cost", "indoor"}) write(v, k, s.opt(k));
      out.put(v);
      if (names.length() > 0) names.append(" → ");
      names.append(s.optString("name"));
    }
    write(draft, "stops", out);
    new AlertDialog.Builder(this)
        .setTitle("웹 다이어리에 코스 가져오기")
        .setMessage(names + "\n\n장소와 예상 시간·비용만 옮겨요. 비공개 메모와 방문 날짜는 기기에 남아요. 웹에서 공유할 내용을 확인하세요.")
        .setNegativeButton("취소", null)
        .setPositiveButton(
            "웹에서 계속", (d, w) -> external(SITE + "/#route-draft=" + Uri.encode(draft.toString())))
        .show();
  }

  private void calendar(JSONObject c) {
    long start =
        LocalDate.parse(c.optString("day"))
            .atTime(14, 0)
            .atZone(ZoneId.systemDefault())
            .toInstant()
            .toEpochMilli();
    int mins = 0;
    for (int i = 0; i < stops(c).length(); i++)
      mins += stops(c).optJSONObject(i).optInt("minutes", 30);
    Intent i =
        new Intent(Intent.ACTION_INSERT, CalendarContract.Events.CONTENT_URI)
            .putExtra(CalendarContract.Events.TITLE, c.optString("title"))
            .putExtra(CalendarContract.Events.EVENT_LOCATION, c.optString("area"))
            .putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, start)
            .putExtra(CalendarContract.EXTRA_EVENT_END_TIME, start + Math.max(1, mins) * 60000L);
    launch(i);
  }

  private void share(JSONObject c) {
    String id = c.optString("id");
    if (!id.matches("[A-Za-z0-9-]{1,64}")) return;
    Intent send =
        new Intent(Intent.ACTION_SEND)
            .setType("text/plain")
            .putExtra(Intent.EXTRA_TEXT, SITE + "/c/" + id);
    launch(Intent.createChooser(send, "코스 공유"));
  }

  private void external(String url) {
    if (!"https".equals(Uri.parse(url).getScheme())) return;
    launch(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
  }

  private void launch(Intent i) {
    try {
      startActivity(i);
    } catch (android.content.ActivityNotFoundException e) {
      toast("열 수 있는 앱을 찾지 못했어요.");
    }
  }
}
