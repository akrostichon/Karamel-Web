using System.Text.Json;
using Karamel.Web.Contracts;
using Karamel.Web.Models;

namespace Karamel.Web.Tests;

public class KaraXmlTests
{
    [Theory]
    [InlineData(MediaType.Mp3Cdg, null, "song.cdg", null, true)]
    [InlineData(MediaType.Mp3Cdg, "song.mp3", "", null, true)]
    [InlineData(MediaType.Mp3Cdg, "song.mp3", "song.cdg", null, false)]
    [InlineData(MediaType.Video, null, null, "", true)]
    [InlineData(MediaType.Video, null, null, "song.mp4", false)]
    [InlineData(MediaType.KaraXml, null, null, null, true)]
    [InlineData(MediaType.KaraXml, "song.mp3", null, null, false)]
    [InlineData(MediaType.KaraXml, "song.wav", null, null, false)]
    [InlineData((MediaType)99, null, null, null, false)]
    public void OnlyMissingFilesForKnownFormatsNeedEnrichment(
        MediaType type, string? mp3, string? cdg, string? video, bool expected)
    {
        var song = new Song
        {
            Artist = "Demo", Title = "First", MediaType = type,
            Mp3FileName = mp3, CdgFileName = cdg, VideoFileName = video
        };

        Assert.Equal(expected, song.NeedsLocalFiles());
    }

    [Fact]
    public void LocalPairRoundTripsWithoutUploadingFileInformation()
    {
        var song = new Song
        {
            Artist = "Demo", Title = "First", MediaType = MediaType.KaraXml,
            Path = "private", Mp3FileName = "local.v2.mp3", DurationSeconds = 12
        };
        var dto = SongConverters.ConvertSongToDto(song);
        Assert.Equal("karaxml", dto.MediaType);
        var local = SongConverters.ConvertDtoToSong(dto);
        Assert.Equal(MediaType.KaraXml, local.MediaType);
        Assert.Equal(song.Mp3FileName, local.GetPrimaryFileName());

        var upload = SongConverters.ConvertSongToUploadDto(song);
        var json = JsonSerializer.SerializeToElement(upload, JsonSerializerOptions.Web);
        Assert.DoesNotContain("private", json.ToString());
        Assert.DoesNotContain("local.v2", json.ToString());
        var remote = SongConverters.ConvertJsonToSong(json);
        Assert.Equal(MediaType.KaraXml, remote.MediaType);
        Assert.Equal(12, remote.DurationSeconds);
        Assert.False(remote.IsValid());
    }
}
