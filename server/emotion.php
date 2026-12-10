<?php
declare(strict_types=1);

/**
 * Optional leading model metadata. It is presentation only, never a command.
 * The parser buffers at most the possible short marker; ordinary text streams
 * immediately. Unrecognized names cannot become executable client actions.
 */
final class CapybaraEmotionPrefix {
    public const ALLOWED = ['happy','laughing','sad','confused','surprised','love','anxious','greeting','celebrating','thinking','patient'];
    private const PREFIX = '[[CAPY_EMOTION:';
    private string $pending = '';
    private bool $resolved = false;
    private bool $skipLineBreak = false;

    /** @return array{text:string,emotion:?string} */
    public function push(string $text, bool $final = false): array {
        if ($this->resolved) {
            if ($this->skipLineBreak && $text !== '') {
                $this->skipLineBreak = false;
                $text = preg_replace('/^(?:\r\n|\r|\n)/', '', $text, 1) ?? $text;
            }
            return ['text'=>$text,'emotion'=>null];
        }
        $this->pending .= $text;
        $probe = ltrim($this->pending, " \t\r\n");
        if (!$final && strlen($this->pending) <= 64 &&
            (str_starts_with(self::PREFIX, $probe) ||
             (str_starts_with($probe, self::PREFIX) && !str_contains($probe, ']]')))) {
            return ['text'=>'','emotion'=>null];
        }
        $this->resolved = true;
        $buffer = $this->pending;
        $this->pending = '';
        if (preg_match('/^\[\[CAPY_EMOTION:([a-z_]{1,24})\]\]/D', $probe, $matches)) {
            $tail = substr($probe, strlen($matches[0]));
            $this->skipLineBreak = $tail === '' && !$final;
            $tail = preg_replace('/^(?:\r\n|\r|\n)/', '', $tail, 1) ?? $tail;
            return ['text'=>$tail,'emotion'=>in_array($matches[1],self::ALLOWED,true)?$matches[1]:null];
        }
        return ['text'=>$buffer,'emotion'=>null];
    }
}
