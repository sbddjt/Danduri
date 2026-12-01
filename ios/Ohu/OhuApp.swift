import EventKit
import EventKitUI
import SwiftUI
import UIKit
import WebKit

private let site = URL(string: "https://ohu-collect-seoul.pithyemu2.chatgpt.site")!
private let accent = Color(red: 0.60, green: 0.22, blue: 0.39)

struct OutingLink: Codable, Hashable {
    var label: String
    var url: URL
}
struct OutingStory: Codable, Hashable {
    var title: String
    var author: String
    var date: String
    var url: URL
}
struct VenueGuide: Codable, Hashable {
    var address: String?
    var access: String
    var source: OutingLink?
    var booking: OutingLink?
    var story: OutingStory?
    var checked: String?
}
struct Stop: Codable, Hashable {
    var name: String
    var minutes: Int
    var cost: Int
    var indoor: Bool
    var guide: VenueGuide? = nil
}

struct Course: Codable, Hashable, Identifiable {
    var id: String
    var title: String
    var area: String
    var category: String
    var cover: String
    var summary: String
    var creator: String?
    var sourceArticle: OutingStory?
    var activities: [String]?
    var stops: [Stop]
    var link: URL {
        site.appendingPathComponent("c").appendingPathComponent(id)
    }
}

struct Memory: Codable, Identifiable {
    var id = UUID()
    var course: Course
    var date = Date()
    var inDiary = false
    var visited = Set<Int>()
    var note = ""
}

private struct CourseDraft: Encodable {
    let title: String
    let area: String
    let category: String
    let cover: String
    let parent: String
    struct SharedStop: Encodable {
        var name: String
        var minutes: Int
        var cost: Int
        var indoor: Bool
    }
    let stops: [SharedStop]
    init(_ memory: Memory) {
        let c = memory.course
        title = c.title; area = c.area; category = c.category; cover = c.cover; parent = c.id
        stops = c.stops.enumerated().compactMap { index, stop in
            guard memory.visited.isEmpty || memory.visited.contains(index) else { return nil }
            return SharedStop(name: stop.name, minutes: stop.minutes, cost: stop.cost, indoor: stop.indoor)
        }
    }

    var handoff: URL? {
        guard let data = try? JSONEncoder().encode(self),
              let json = String(data: data, encoding: .utf8) else { return nil }
        var components = URLComponents(url: site.appendingPathComponent(""), resolvingAgainstBaseURL: false)
        components?.fragment = "route-draft=" + json
        return components?.url
    }
}

@MainActor
final class Shelf: ObservableObject {
    @Published var courses: [Course] = []
    @Published var records: [Memory] = []
    @Published var problem = ""
    @Published var hidden = Set<String>()
    private var hiddenFile: URL? {
        file?.deletingLastPathComponent().appendingPathComponent("hidden-v1.json")
    }

    func mute(_ author: String?) {
        var next = hidden
        if let author {
            next.insert(author)
        } else {
            next.removeAll()
        }
        guard let url = hiddenFile else { return }
        do { try JSONEncoder().encode(next).write(to: url, options: [.atomic, .completeFileProtection]); hidden = next }
        catch { problem = "숨김 설정을 저장하지 못했어요." }
    }

    private let file: URL?
    init() {
        if let url = Bundle.main.url(forResource: "courses", withExtension: "json", subdirectory: "shared"),
           let data = try? Data(contentsOf: url)
        {
            courses = (try? JSONDecoder().decode([Course].self, from: data)) ?? []
        }
        file = try? FileManager.default.url(
            for: .applicationSupportDirectory,
            in: .userDomainMask,
            appropriateFor: nil,
            create: true
        ).appendingPathComponent("outing-v1.json")
        if let url = hiddenFile, let data = try? Data(contentsOf: url), let values = try? JSONDecoder().decode(
            Set<String>.self,
            from: data
        ) {
            hidden = values
        }
        if let file, FileManager.default.fileExists(atPath: file.path) {
            do { records = try JSONDecoder().decode([Memory].self, from: Data(contentsOf: file)) }
            catch { problem = "이 기기의 기록을 읽지 못했어요." }
        }
    }

    private func save(_ next: [Memory]) -> Bool {
        guard let file else { problem = "저장 공간에 접근할 수 없어요."; return false }
        do {
            let data = try JSONEncoder().encode(next)
            try data.write(to: file, options: [.atomic, .completeFileProtection])
            var url = file; var resource = URLResourceValues(); resource.isExcludedFromBackup = true; try? url
                .setResourceValues(resource)
            records = next; return true
        } catch { problem = "기록을 저장하지 못했어요. 저장 공간을 확인해 주세요."; return false }
    }

    @discardableResult func put(_ record: Memory) -> Bool {
        save([record] + records.filter { $0.id != record.id })
    }

    @discardableResult func remove(_ id: UUID) -> Bool {
        save(records.filter { $0.id != id })
    }

    func loadShared(_ text: String) async throws -> Course {
        guard let url = URL(string: text.trimmingCharacters(in: .whitespacesAndNewlines)),
              url.scheme == "https", url.host == site.host,
              url.pathComponents.count == 3, url.pathComponents[1] == "c",
              url.lastPathComponent.range(of: "^[a-zA-Z0-9-]{1,64}$", options: .regularExpression) != nil
        else { throw ImportError.invalid }
        if let local = courses.first(where: { $0.id == url.lastPathComponent }) {
            return local
        }
        var parts = URLComponents(url: site.appendingPathComponent("api/courses"), resolvingAgainstBaseURL: false)!
        parts.queryItems = [URLQueryItem(name: "id", value: url.lastPathComponent)]
        var request = URLRequest(url: parts.url!); request.timeoutInterval = 12; request
            .cachePolicy = .reloadIgnoringLocalCacheData
        let (data, response) = try await URLSession.shared.data(for: request)
        guard (response as? HTTPURLResponse)?.statusCode == 200, data.count < 240_000 else { throw ImportError.closed }
        struct Envelope: Decodable { let course: Course }
        let course = try JSONDecoder().decode(Envelope.self, from: data).course
        if let author = course.creator, hidden.contains(author) {
            throw ImportError.hidden
        }
        return course
    }

    enum ImportError: LocalizedError, Equatable {
        case invalid, closed, hidden
        var errorDescription: String? {
            switch self {
            case .invalid: return "단둘이에서 복사한 코스 링크를 넣어주세요.";case .closed: return "공유가 종료됐거나 연결할 수 없어요.";case .hidden: return "이 기기에서 숨긴 작성자의 코스예요."
            }
        }
    }
}

private struct Cover: View {
    let course: Course
    let height: CGFloat
    var body: some View {
        let known = ["bukchon", "yeonnam", "seongsu", "mangwon", "books", "gallery"]
        let file = known.contains(course.cover) ? course.cover : "bukchon"
        ZStack {
            Color(red: 0.92, green: 0.90, blue: 0.84)
            if let url = Bundle.main.url(forResource: file, withExtension: "jpg", subdirectory: "shared/media"),
               let picture = UIImage(contentsOfFile: url.path)
            {
                GeometryReader { g in Image(uiImage: picture).resizable().scaledToFill().frame(
                    width: g.size.width,
                    height: g.size.height
                ).clipped() }
            }
        }.frame(height: height).clipShape(RoundedRectangle(cornerRadius: 14)).accessibilityHidden(true)
    }
}

private struct Discovery: View {
    @EnvironmentObject var shelf: Shelf
    @Binding var tab: Int
    @State private var district = "모든 동네"
    @State private var activity = "모든 활동"
    @State private var address = ""
    @State private var failedLink: URL?
    @State private var showingImport = false
    @State private var loading = false
    @State private var course: Course?
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text("어디에서, 뭐 하고 놀까요?").font(.title2.bold())
                    HStack {
                        Picker("동네", selection: $district) {
                            ForEach(["모든 동네","북촌","망원","삼청","서촌","성수","연남"], id: \.self) { Text($0) }
                        }
                        Picker("활동", selection: $activity) {
                            ForEach(["모든 활동","산책","카페","전시","먹거리","책·소품","실내"], id: \.self) { Text($0) }
                        }
                    }.pickerStyle(.menu)
                    Button("공유받은 코스 가져오기") { showingImport.toggle() }.buttonStyle(.bordered)
                    if showingImport {
                        TextField("단둘이 코스 링크", text: $address).textFieldStyle(.roundedBorder).keyboardType(.URL)
                            .autocapitalization(.none).disableAutocorrection(true)
                        Button(loading ? "불러오는 중…" : "가져오기") {
                            Task {
                                loading = true; defer { loading = false }; do {
                                    failedLink = nil
                                    course = try await shelf.loadShared(address)
                                } catch {
                                    shelf.problem = error.localizedDescription
                                    if (error as? Shelf.ImportError) != .hidden,
                                       let u = URL(string: address.trimmingCharacters(in: .whitespacesAndNewlines)),
                                       u.scheme == "https", u.host == site.host, u.pathComponents.count == 3,
                                       u.pathComponents[1] == "c", u.lastPathComponent.range(
                                           of: "^[a-zA-Z0-9-]{1,64}$",
                                           options: .regularExpression
                                       ) != nil
                                    {
                                        failedLink = site.appendingPathComponent("c")
                                            .appendingPathComponent(u.lastPathComponent)
                                    }
                                }
                            }
                        }.disabled(loading || address.isEmpty)
                        if let failedLink {
                            Link("원본 링크를 브라우저에서 열기", destination: failedLink)
                        }
                    }
                    Link("멤버 후기와 최신 코스 보기", destination: site).font(.footnote)
                    if !shelf.hidden.isEmpty {
                        Button("작성자 숨김 해제") { shelf.mute(nil) }.font(.footnote)
                    }
                    let matches = shelf.courses.filter { c in
                        (district == "모든 동네" || c.area.contains(district)) &&
                        (activity == "모든 활동" || c.activities?.contains(activity) == true)
                    }
                    if matches.isEmpty {
                        Text("이 조건에 맞는 기본 코스가 아직 없어요.").foregroundStyle(.secondary)
                        Button("조건 지우기") { district = "모든 동네"; activity = "모든 활동" }
                    }
                    ForEach(matches) { c in
                        Button { course = c } label: {
                            VStack(alignment: .leading, spacing: 5) {
                                Cover(course: c, height: 156); Text(c.area + (c.sourceArticle == nil ? " · 편집실 추천" : " · 시민기자 방문기")).font(.caption)
                                    .foregroundStyle(accent); Text(c.title).font(.title3.bold())
                                    .foregroundStyle(.primary)
                            }
                        }.buttonStyle(.plain)
                    }
                }.padding()
            }.navigationTitle("단둘이")
                .sheet(item: $course) { CourseDetail(course: $0, onAdded: { course = nil; tab = 1 }) }
        }
    }
}

private struct CourseDetail: View {
    let course: Course
    let onAdded: () -> Void
    @EnvironmentObject var shelf: Shelf
    @Environment(\.dismiss) private var dismiss
    @State private var picked: Set<Int>
    @State private var date = Date()
    init(course: Course, onAdded: @escaping () -> Void) {
        self.course = course; self.onAdded = onAdded; _picked = State(initialValue: Set(course.stops.indices))
    }

    var body: some View {
        NavigationStack { Form {
            Section { Cover(course: course, height: 156); Text(course.title).font(.title2.bold()); Text(course.summary)
            }
            if let story = course.sourceArticle {
                Section("현장 방문기") {
                    Text(story.author + " · 시민기자 · " + story.date)
                    Link("원문과 사진 보기", destination: story.url)
                }
            }
            Link("이 코스의 회원 후기 보기", destination: URL(string: course.link.absoluteString + "#reviews")!)
            Section("내 일정에 담을 장소") {
                ForEach(Array(course.stops.enumerated()), id: \.offset) { i, s in
                    Toggle(isOn: Binding(
                        get: { picked.contains(i) },
                        set: {
                            if $0 {
                                picked.insert(i)
                            } else {
                                picked.remove(i)
                            }
                        }
                    )) {
                        VStack(alignment: .leading) {
                            Text(s.name); Text((s.minutes > 0 ? "\(s.minutes)분" : "체류 시간 미정") + " · " + (s.cost < 0 ? "비용 미정" : "\(s.cost.formatted())원"))
                                .font(.caption).foregroundStyle(.secondary)
                        }
                    }
                    if let g = s.guide {
                        DisclosureGroup(s.name + " 이용 안내") {
                            if let address = g.address { Text(address) }
                            Text(g.access)
                            if let link = g.booking { Link(link.label, destination: link.url) }
                            if let link = g.source { Link(link.label, destination: link.url) }
                            if let story = g.story { Link(story.author + "의 현장 방문기", destination: story.url) }
                            if let day = g.checked { Text(day + " 확인").font(.caption) }
                        }
                    }
                }
                DatePicker("방문 날짜", selection: $date, displayedComponents: .date)
            }
            Button("내 일정에 담기") {
                var c = course; c.stops = course.stops.enumerated()
                    .compactMap { picked.contains($0.offset) ? $0.element : nil }; var m = Memory(course: c); m
                    .date = date; if shelf.put(m)
                {
                    onAdded()
                }
            }.disabled(picked.isEmpty)
            if let author = course.creator {
                Link(
                    "이 코스 신고",
                    destination: site.appendingPathComponent("support").appending(queryItems: [URLQueryItem(
                        name: "course",
                        value: course.id
                    )])
                )
                Button("이 작성자 숨기기") { shelf.mute(author); dismiss() }
            }
            ShareLink(item: course.link) { Label("코스 링크 공유", systemImage: "square.and.arrow.up") }
        }.navigationTitle("코스 미리보기").navigationBarTitleDisplayMode(.inline).toolbar { Button("닫기") { dismiss() } } }
    }
}

private struct Records: View {
    @EnvironmentObject var shelf: Shelf
    let diary: Bool
    @Binding var tab: Int
    var body: some View {
        NavigationStack {
            let rows = shelf.records.filter { $0.inDiary == diary }
            List {
                if rows.isEmpty {
                    ContentUnavailableView(
                        diary ? "아직 남긴 하루가 없어요" : "첫 일정을 담아보세요",
                        systemImage: diary ? "book" : "map",
                        description: Text("코스 발견에서 시작할 수 있어요.")
                    )
                }
                ForEach(rows) { memory in NavigationLink(value: memory.id) {
                    VStack(alignment: .leading, spacing: 5) {
                        Text(memory.date, style: .date).font(.caption)
                            .foregroundStyle(accent); Text(memory.course.title)
                            .font(.headline); Text(memory.course.area)
                            .foregroundStyle(.secondary)
                    }
                } }
            }.navigationTitle(diary ? "다이어리" : "내 일정").navigationDestination(for: UUID.self) { id in MemoryView(
                id: id,
                onFinish: { tab = 2 }
            ) }
        }
    }
}

private struct EventComposer: UIViewControllerRepresentable {
    var record: Memory
    var close: () -> Void
    class Coordinator: NSObject, EKEventEditViewDelegate {
        let close: () -> Void
        let store = EKEventStore()
        init(_ close: @escaping () -> Void) {
            self.close = close
        }

        func eventEditViewController(_: EKEventEditViewController, didCompleteWith _: EKEventEditViewAction) {
            close()
        }
    }

    func makeCoordinator() -> Coordinator {
        Coordinator(close)
    }

    func makeUIViewController(context: Context) -> EKEventEditViewController {
        let vc = EKEventEditViewController(); let store = context.coordinator.store; let e = EKEvent(eventStore: store)
        e.title = record.course.title; e.location = record.course.area; e.startDate = Calendar.current.date(
            bySettingHour: 14,
            minute: 0,
            second: 0,
            of: record.date
        ) ?? record.date
        e.endDate = e.startDate.addingTimeInterval(TimeInterval(max(
            1,
            record.course.stops.reduce(0) { $0 + $1.minutes }
        ) * 60))
        vc.eventStore = store; vc.event = e; vc.editViewDelegate = context.coordinator; return vc
    }

    func updateUIViewController(_: EKEventEditViewController, context _: Context) {}
}

private struct MemoryView: View {
    @EnvironmentObject var shelf: Shelf
    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL
    let id: UUID
    let onFinish: () -> Void
    @State private var calendar = false
    @State private var addPlace = ""
    @State private var note = ""
    @State private var deleting = false
    @State private var preview = false
    var body: some View {
        if let m = shelf.records.first(where: { $0.id == id }) {
            Form {
                Section { Cover(course: m.course, height: 135); Text(m.course.title).font(.title2.bold()); DatePicker(
                    "방문 날짜",
                    selection: Binding(get: { m.date }, set: { var v = m; v.date = $0; shelf.put(v) }),
                    displayedComponents: .date
                ) }
                Section("방문 장소") {
                    ForEach(Array(m.course.stops.enumerated()), id: \.offset) { i, s in
                        HStack {
                            Button {
                                var v = m; if v.visited.contains(i) {
                                    v.visited.remove(i)
                                } else {
                                    v.visited.insert(i)
                                }; shelf.put(v)
                            } label: { Label(
                                s.name,
                                systemImage: m.visited.contains(i) ? "checkmark.circle.fill" : "circle"
                            ) }.buttonStyle(.borderless)
                            Spacer()
                            Link(
                                "지도",
                                destination: URL(string: "https://map.naver.com/p/search")!
                                    .appendingPathComponent(s.name)
                            ).font(.caption)
                        }
                    }
                    HStack {
                        TextField("들른 장소 추가", text: $addPlace); Button("추가") {
                            let name = addPlace.trimmingCharacters(in: .whitespacesAndNewlines); guard !name.isEmpty,
                                                                                                       m.course.stops
                                                                                                           .count < 15
                            else { return
                            }; var v = m; v
                                .course.stops
                                .append(Stop(
                                    name: String(name
                                        .prefix(
                                            75
                                        )),
                                    minutes: 30,
                                    cost: -1,
                                    indoor: false
                                )); v.visited
                                .insert(v
                                    .course.stops
                                    .count -
                                    1); if shelf
                                .put(v)
                            {
                                addPlace = ""
                            }
                        }
                        .buttonStyle(.borderless).disabled(addPlace.isEmpty || m.course.stops.count >= 15)
                    }
                }
                Button("휴대폰 캘린더에 추가") { calendar = true }
                Section("기기에만 남는 한 줄") {
                    TextField("오늘 기억하고 싶은 순간", text: $note, axis: .vertical).lineLimit(2 ... 5)
                    Button(m.inDiary ? "메모 저장" : "다녀온 하루 기록하기") {
                        var v = m; v.inDiary = true; v.note = String(note.prefix(1500)); if shelf.put(v),
                                                                                            !m.inDiary
                        {
                            dismiss(); onFinish()
                        }
                    }
                }
                if m.inDiary {
                    Button("내 코스 공유 준비") { preview = true }
                }
                Button("이 기록 삭제", role: .destructive) { deleting = true }
            }.navigationTitle(m.inDiary ? "하루 기록" : "내 일정").navigationBarTitleDisplayMode(.inline)
                .onAppear { note = m.note }.sheet(isPresented: $calendar) { EventComposer(
                    record: m,
                    close: { calendar = false }
                ) }
                .alert("이 기기의 기록을 삭제할까요?", isPresented: $deleting) { Button("취소", role: .cancel) {}; Button(
                    "삭제",
                    role: .destructive
                ) {
                    if shelf.remove(id) {
                        dismiss()
                    }
                }}
                .sheet(isPresented: $preview) {
                    let d = CourseDraft(m); NavigationStack { List { Section("웹으로 가져갈 코스") { Text(d.title); ForEach(
                        Array(d.stops.enumerated()),
                        id: \.offset
                    ) { _, s in Text(s.name) }}; Section {
                        Text("방문 날짜와 비공개 메모는 기기에 남아요. 웹에서 코스와 공개 팁을 확인한 다음 공유할 수 있어요."); if let u = d
                            .handoff
                        {
                            Button("웹에서 계속") { preview = false; openURL(u) }
                        }
                    }}.navigationTitle("공유 미리보기")
                        .toolbar { Button("닫기") { preview = false }}
                    }
                }
        } else {
            Text("기록을 찾을 수 없어요.")
        }
    }
}

private struct PocketScreen: UIViewRepresentable {
    let onLegacy: (String) -> Void
    func makeCoordinator() -> Coordinator { Coordinator(onLegacy: onLegacy) }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.userContentController.add(context.coordinator, name: "danduri")
        let view = WKWebView(frame: .zero, configuration: config)
        view.navigationDelegate = context.coordinator
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.isOpaque = false
        if let url = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "shared/together") {
            context.coordinator.local = url
            view.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
        }
        return view
    }
    func updateUIView(_ view: WKWebView, context: Context) {}
    static func dismantleUIView(_ view: WKWebView, coordinator: Coordinator) {
        view.configuration.userContentController.removeScriptMessageHandler(forName: "danduri")
        view.navigationDelegate = nil
    }

    final class Coordinator: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
        var local: URL?
        let onLegacy: (String) -> Void
        init(onLegacy: @escaping (String) -> Void) { self.onLegacy = onLegacy }
        func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let url = action.request.url, url.isFileURL, url.path == local?.path else {
                decisionHandler(.cancel)
                return
            }
            decisionHandler(.allow)
        }
        func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
            guard message.frameInfo.isMainFrame, message.webView?.url?.path == local?.path,
                  let info = message.body as? [String: String] else { return }
            if info["action"] == "legacy", let tab = info["tab"], ["plans","diary","discover"].contains(tab) {
                onLegacy(tab)
                return
            }
            if info["action"] == "saveImage", let raw = info["data"], raw.count <= 3500000,
               let data = Data(base64Encoded: raw), let image = UIImage(data: data),
               let root = message.webView?.window?.rootViewController {
                var top = root
                while let next = top.presentedViewController { top = next }
                let chooser = UIActivityViewController(activityItems: [image], applicationActivities: nil)
                chooser.popoverPresentationController?.sourceView = top.view
                top.present(chooser, animated: true)
                return
            }
            guard let raw = info["url"], raw.count <= 24000, let url = URL(string: raw),
                  url.scheme == "https", url.host != nil else { return }
            if info["action"] == "open" {
                UIApplication.shared.open(url)
            } else if info["action"] == "share", url.host == site.host, url.path.hasPrefix("/together/"),
                      let root = message.webView?.window?.rootViewController {
                var top = root
                while let next = top.presentedViewController { top = next }
                let chooser = UIActivityViewController(activityItems: [url], applicationActivities: nil)
                chooser.popoverPresentationController?.sourceView = top.view
                top.present(chooser, animated: true)
            }
        }
    }
}

@main
struct OhuApp: App {
    @StateObject private var shelf = Shelf()
    @State private var tab = 0
    @State private var legacy = false
    var body: some Scene {
        WindowGroup {
            PocketScreen { section in
                tab = section == "diary" ? 2 : section == "plans" ? 1 : 0
                legacy = true
            }
            .background(Color(red: 1, green: 0.99, blue: 0.97))
            .sheet(isPresented: $legacy) {
                VStack(spacing: 0) {
                    HStack { Button("‹ 단둘이 지도") { legacy = false }; Spacer() }.padding(.horizontal).padding(.top, 12)
                    TabView(selection: $tab) {
                        Discovery(tab: $tab).tabItem { Label("코스 발견", systemImage: "safari") }.tag(0); Records(
                            diary: false,
                            tab: $tab
                        ).tabItem { Label("내 일정", systemImage: "map") }.tag(1); Records(diary: true, tab: $tab).tabItem { Label(
                            "다이어리",
                            systemImage: "book"
                        ) }.tag(2)
                    }
                    .environmentObject(shelf).tint(accent).environment(\.locale, Locale(identifier: "ko_KR"))
                    .alert(
                        "단둘이",
                        isPresented: Binding(get: { !shelf.problem.isEmpty }, set: {
                            if !$0 {
                                shelf.problem = ""
                            }
                        })
                    ) { Button("확인") { shelf.problem = "" }} message: { Text(shelf.problem) }
                }
            }
        }
    }
}
