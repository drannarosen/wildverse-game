// Write down what is said in each sound file, using the transcriber built into macOS 26.
// Everything stays on this Mac. Prints one line per file: its path, a tab, and the words.
import AVFoundation
import Speech

@main struct Transcribe {
  static func main() async throws {
    for path in CommandLine.arguments.dropFirst() {
      let transcriber = SpeechTranscriber(locale: Locale(identifier: "en_US"), preset: .transcription)
      let analyzer = SpeechAnalyzer(modules: [transcriber])
      async let words = transcriber.results.reduce(into: "") { $0 += String($1.text.characters) }
      let file = try AVAudioFile(forReading: URL(fileURLWithPath: path))
      if let end = try await analyzer.analyzeSequence(from: file) {
        try await analyzer.finalizeAndFinish(through: end)
      } else {
        await analyzer.cancelAndFinishNow()
      }
      print(path + "\t" + (try await words).trimmingCharacters(in: .whitespacesAndNewlines))
    }
  }
}
