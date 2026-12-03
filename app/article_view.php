<?php
declare(strict_types=1);

function attachment_list(array $article, array $removed = []): void
{
    $files = $article['attachments'] ?? [];
    if (!$files):?>
        <div class="empty-file"><span aria-hidden="true">▧</span>Kein Anhang</div>
    <?php else:?>
        <div class="attachment-list">
            <?php foreach ($files as $file):
                $url = 'attachment.php?' . http_build_query(['file' => $file['ID'], 'id' => $article['ID']]);
                $size = $file['Dateigroesse'] < 1024 ? $file['Dateigroesse'] . ' B' : number_format($file['Dateigroesse'] / 1024, 0, ',', '.') . ' KB';
                ?>
                <div class="file-card">
                    <span class="file-icon" aria-hidden="true">▧</span>
                    <span class="file-name"><?=e($file['Dateiname'])?></span>
                    <span class="muted"><?=e($size)?></span>
                    <a href="<?=e($url)?>" target="_blank" rel="noopener" class="text-button">Öffnen ↗</a>
                    <a href="<?=e($url . '&download=1')?>" class="text-button">Herunterladen</a>
                    <label class="checkbox"><input type="checkbox" name="remove_attachments[]" value="<?=e($file['ID'])?>" <?=in_array((string)$file['ID'], $removed, true) ? 'checked' : ''?>> Entfernen</label>
                </div>
            <?php endforeach;?>
        </div>
    <?php endif;
}

function journal_option_data(array $journal): array
{
    return [
        'version' => journal_version($journal),
        'issn' => (string)$journal['ISSN'],
        'publisher' => (string)$journal['Verlag'],
        'impact' => (string)$journal['Impact'],
        'url' => journal_url($journal['URL']),
        'title' => (string)$journal['Titel'],
    ];
}
